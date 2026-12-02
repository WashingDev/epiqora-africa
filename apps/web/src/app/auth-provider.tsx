"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type Keycloak from "keycloak-js";

type AuthStatus = "loading" | "anonymous" | "authenticated" | "error";

type AuthContextValue = {
  status: AuthStatus;
  error: string | null;
  userName: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  getToken: () => Promise<string>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function getRedirectUri() {
  const baseUrl =
    process.env.NEXT_PUBLIC_WEB_URL?.replace(/\/+$/, "") ??
    window.location.origin;
  return `${baseUrl}/login`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const url = process.env.NEXT_PUBLIC_KEYCLOAK_URL;
  const realm = process.env.NEXT_PUBLIC_KEYCLOAK_REALM;
  const clientId = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID;
  const configurationError =
    !url || !realm || !clientId
      ? "Set NEXT_PUBLIC_KEYCLOAK_URL, NEXT_PUBLIC_KEYCLOAK_REALM, and NEXT_PUBLIC_KEYCLOAK_CLIENT_ID to enable sign-in."
      : null;
  const [status, setStatus] = useState<AuthStatus>(
    configurationError ? "error" : "loading",
  );
  const [error, setError] = useState<string | null>(configurationError);
  const [userName, setUserName] = useState<string | null>(null);
  const keycloakRef = useRef<Keycloak | null>(null);

  useEffect(() => {
    if (!url || !realm || !clientId) {
      return;
    }

    const config = { url, realm, clientId };
    let active = true;

    async function initialize() {
      try {
        const { default: KeycloakClient } = await import("keycloak-js");
        const keycloak = new KeycloakClient(config);
        keycloak.onAuthLogout = () => {
          if (active) {
            setUserName(null);
            setStatus("anonymous");
          }
        };

        const authenticated = await keycloak.init({
          pkceMethod: "S256",
          checkLoginIframe: false,
        });

        if (!active) {
          return;
        }

        keycloakRef.current = keycloak;
        const name = keycloak.tokenParsed?.name;
        const username = keycloak.tokenParsed?.preferred_username;
        setUserName(
          typeof name === "string"
            ? name
            : typeof username === "string"
              ? username
              : null,
        );
        setStatus(authenticated ? "authenticated" : "anonymous");
      } catch {
        if (active) {
          setError(
            "Could not connect to Keycloak. Check the URL, realm, and browser client configuration.",
          );
          setStatus("error");
        }
      }
    }

    void initialize();

    return () => {
      active = false;
      keycloakRef.current = null;
    };
  }, [clientId, realm, url]);

  const login = useCallback(async () => {
    const keycloak = keycloakRef.current;
    if (!keycloak) {
      throw new Error("The sign-in service is not ready.");
    }
    await keycloak.login({ redirectUri: getRedirectUri() });
  }, []);

  const logout = useCallback(async () => {
    const keycloak = keycloakRef.current;
    if (!keycloak) {
      throw new Error("The sign-in service is not ready.");
    }
    await keycloak.logout({ redirectUri: getRedirectUri() });
  }, []);

  const getToken = useCallback(async () => {
    const keycloak = keycloakRef.current;
    if (!keycloak?.authenticated) {
      throw new Error("Your sign-in session has expired. Please sign in again.");
    }

    try {
      await keycloak.updateToken(30);
    } catch {
      setUserName(null);
      setStatus("anonymous");
      throw new Error("Your sign-in session has expired. Please sign in again.");
    }

    if (!keycloak.token) {
      throw new Error("Keycloak did not provide an access token.");
    }

    return keycloak.token;
  }, []);

  return (
    <AuthContext.Provider
      value={{ status, error, userName, login, logout, getToken }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
