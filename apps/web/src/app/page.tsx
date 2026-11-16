"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";
import {
  fetchDashboardAssignments,
  type DashboardAssignment,
} from "./dashboard-context";
import { getDashboardSlug } from "./dashboard-config";

type AssignmentStatus = "loading" | "ready" | "error";

export default function Home() {
  const router = useRouter();
  const { status, error: authError, login, logout, getToken } = useAuth();
  const [assignments, setAssignments] = useState<DashboardAssignment[]>([]);
  const [assignmentStatus, setAssignmentStatus] =
    useState<AssignmentStatus>("loading");
  const [assignmentError, setAssignmentError] = useState("");
  const [signInPending, setSignInPending] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (status !== "authenticated") {
      return;
    }

    let active = true;

    async function loadAssignments() {
      try {
        const token = await getToken();
        const result = await fetchDashboardAssignments(token);
        const available = result.filter((assignment) =>
          getDashboardSlug(assignment.role.code),
        );

        if (!active) {
          return;
        }

        setAssignments(available);
        setAssignmentStatus("ready");
        if (available.length === 1) {
          const slug = getDashboardSlug(available[0].role.code);
          if (slug) {
            router.replace(
              `/dashboard/${slug}/${encodeURIComponent(available[0].organizationId)}`,
            );
          }
        }
      } catch (loadError) {
        if (active) {
          setAssignmentError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load your assigned dashboard.",
          );
          setAssignmentStatus("error");
        }
      }
    }

    void loadAssignments();
    return () => {
      active = false;
    };
  }, [getToken, router, status]);

  async function handleSignIn() {
    setSignInPending(true);
    setActionError("");
    try {
      await login();
    } catch (loginError) {
      setActionError(
        loginError instanceof Error
          ? loginError.message
          : "Could not start sign-in.",
      );
      setSignInPending(false);
    }
  }

  async function handleSignOut() {
    try {
      await logout();
    } catch (logoutError) {
      setActionError(
        logoutError instanceof Error
          ? logoutError.message
          : "Could not sign out.",
      );
    }
  }

  if (status === "loading") {
    return <AuthMessage title="Connecting to secure sign-in" loading />;
  }

  if (status === "error") {
    return <AuthMessage title="Sign-in is not configured" message={authError ?? undefined} />;
  }

  if (status === "anonymous") {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-brand">
            <span className="brand-mark">E</span>
            <span className="brand-name">epiqora<span>.</span><small>AFRICA</small></span>
          </div>
          <div className="auth-kicker">EARLY WARNING. INFORMED ACTION.</div>
          <h1>Sign in to Epiqora</h1>
          <p>
            Continue with your Epiqora account. We’ll open the dashboard for
            your active role and organization.
          </p>
          {actionError && <p className="auth-error" role="alert">{actionError}</p>}
          <button
            className="auth-primary-button"
            onClick={handleSignIn}
            disabled={signInPending}
          >
            {signInPending ? "Connecting…" : "Continue to sign in"}
          </button>
          <div className="auth-security-note">
            Authentication is securely handled by Epiqora’s identity provider.
          </div>
        </section>
      </main>
    );
  }

  if (assignmentStatus === "loading") {
    return <AuthMessage title="Finding your assigned dashboard" loading />;
  }

  if (assignmentStatus === "error") {
    return (
      <AuthMessage
        title="Could not load your assigned dashboard"
        message={assignmentError}
        action={
          <button className="auth-secondary-button" onClick={handleSignOut}>
            Sign out
          </button>
        }
      />
    );
  }

  if (assignments.length === 0) {
    return (
      <AuthMessage
        title="No dashboard is assigned"
        message="Ask your organization administrator to assign you an active role and organization."
        action={
          <button className="auth-secondary-button" onClick={handleSignOut}>
            Sign out
          </button>
        }
      />
    );
  }

  if (assignments.length === 1) {
    return <AuthMessage title="Opening your assigned dashboard" loading />;
  }

  return (
    <main className="auth-page">
      <section className="auth-card assignment-card">
        <div className="auth-brand">
          <span className="brand-mark">E</span>
          <span className="brand-name">epiqora<span>.</span><small>AFRICA</small></span>
        </div>
        <div className="auth-kicker">ASSIGNED WORKSPACES</div>
        <h1>Choose an organization</h1>
        <p>
          Your account has access to more than one role or organization. Choose
          where to continue.
        </p>
        <div className="assignment-options">
          {assignments.map((assignment) => {
            const slug = getDashboardSlug(assignment.role.code);
            if (!slug) {
              return null;
            }

            return (
              <button
                className="assignment-option"
                key={`${assignment.membershipId}-${assignment.role.id}`}
                onClick={() =>
                  router.push(
                    `/dashboard/${slug}/${encodeURIComponent(assignment.organizationId)}`,
                  )
                }
              >
                <span className="assignment-avatar">
                  {assignment.organization.name.charAt(0).toUpperCase()}
                </span>
                <span className="assignment-copy">
                  <strong>{assignment.role.name}</strong>
                  <small>{assignment.organization.name}</small>
                  <small>{assignment.organization.code}</small>
                </span>
                <span className="assignment-arrow" aria-hidden="true">→</span>
              </button>
            );
          })}
        </div>
        <button className="auth-link-button" onClick={handleSignOut}>Sign out</button>
      </section>
    </main>
  );
}

function AuthMessage({
  title,
  message,
  action,
  loading = false,
}: {
  title: string;
  message?: string;
  action?: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <main className="auth-page">
      <section className="auth-card auth-message">
        <div className="auth-brand">
          <span className="brand-mark">E</span>
          <span className="brand-name">epiqora<span>.</span><small>AFRICA</small></span>
        </div>
        {loading && <div className="auth-spinner" aria-hidden="true" />}
        <h1>{title}</h1>
        {message && <p role="alert">{message}</p>}
        {action}
      </section>
    </main>
  );
}
