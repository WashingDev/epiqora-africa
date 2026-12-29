"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  clearCsrfToken,
  ensureCsrfToken,
  getApiBaseUrl,
  setCsrfToken,
} from "./api-client";

export type AuthUser = {
  id: string;
  email: string;
  fullName?: string;
};

type AuthStatus = "loading" | "anonymous" | "authenticated" | "error";

type AuthContextValue = {
  status: AuthStatus;
  error: string | null;
  user: AuthUser | null;
  userName: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const configurationError = !configuredApiUrl
    ? "Set NEXT_PUBLIC_API_URL to enable Epiqora authentication."
    : null;

  const [status, setStatus] = useState<AuthStatus>(
    configurationError ? "error" : "loading",
  );
  const [error, setError] = useState<string | null>(configurationError);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (!configuredApiUrl) {
      return;
    }

    let active = true;

    async function checkSession() {
      try {
        const apiUrl = getApiBaseUrl();
        const response = await fetch(`${apiUrl}/auth/session`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        if (!active) {
          return;
        }

        if (response.status === 401) {
          clearCsrfToken();
          setUser(null);
          setStatus("anonymous");
          return;
        }

        if (!response.ok) {
          setError(
            `Could not verify your session (API returned ${response.status}).`,
          );
          setStatus("error");
          return;
        }

        const data = (await response.json()) as {
          authenticated?: boolean;
          user?: { id?: string; email?: string; fullName?: string };
        };

        if (
          data.authenticated &&
          typeof data.user?.id === "string" &&
          typeof data.user?.email === "string"
        ) {
          setUser({
            id: data.user.id,
            email: data.user.email,
            ...(typeof data.user.fullName === "string"
              ? { fullName: data.user.fullName }
              : {}),
          });
          setStatus("authenticated");
          void ensureCsrfToken().catch(() => undefined);
          return;
        }

        clearCsrfToken();
        setUser(null);
        setStatus("anonymous");
      } catch {
        if (active) {
          setError(
            "Could not connect to the Epiqora API. Check NEXT_PUBLIC_API_URL and confirm the server is running.",
          );
          setStatus("error");
        }
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [configuredApiUrl]);

  const login = useCallback(async (email: string, password: string) => {
    const apiUrl = getApiBaseUrl();

    const response = await fetch(`${apiUrl}/auth/login`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
    });

    if (!response.ok) {
      let message = "Invalid email or password.";
      try {
        const errorBody = (await response.json()) as {
          message?: string | string[];
        };
        if (Array.isArray(errorBody.message) && errorBody.message.length > 0) {
          message = errorBody.message.join(", ");
        } else if (typeof errorBody.message === "string") {
          message = errorBody.message;
        }
      } catch {
        // Keep generic error message when response has no JSON body.
      }
      throw new Error(message);
    }

    const data = (await response.json()) as {
      authenticated?: boolean;
      user?: { id?: string; email?: string; fullName?: string };
      csrfToken?: string;
    };

    if (
      !data.authenticated ||
      typeof data.user?.id !== "string" ||
      typeof data.user?.email !== "string"
    ) {
      throw new Error("The API returned an invalid login response.");
    }

    if (typeof data.csrfToken === "string" && data.csrfToken) {
      setCsrfToken(data.csrfToken);
    } else {
      await ensureCsrfToken(true);
    }

    setUser({
      id: data.user.id,
      email: data.user.email,
      ...(typeof data.user.fullName === "string"
        ? { fullName: data.user.fullName }
        : {}),
    });
    setError(null);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    const apiUrl = getApiBaseUrl();
    const csrfToken = await ensureCsrfToken();

    const response = await fetch(`${apiUrl}/auth/logout`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "x-csrf-token": csrfToken,
      },
    });

    if (!response.ok && response.status !== 401) {
      throw new Error(`Could not sign out (API returned ${response.status}).`);
    }

    clearCsrfToken();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const userName = user?.fullName || user?.email || null;

  return (
    <AuthContext.Provider
      value={{ status, error, user, userName, login, logout }}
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
