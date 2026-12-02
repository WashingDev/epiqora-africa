"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../auth-provider";
import {
  fetchDashboardAssignments,
  type DashboardAssignment,
} from "../dashboard-context";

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

        if (!active) {
          return;
        }

        setAssignments(result);
        setAssignmentStatus("ready");

        const accessible = result.filter(
          (assignment) =>
            assignment.roles.length > 0 &&
            assignment.permissions.length > 0,
        );

        if (accessible.length === 1) {
          router.replace(
            `/dashboard/org/${encodeURIComponent(accessible[0].organizationId)}`,
          );
        }
      } catch (loadError) {
        if (active) {
          setAssignmentError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load your assigned workspaces.",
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
    return (
      <AuthMessage
        title="Sign-in is not configured"
        message={authError ?? undefined}
      />
    );
  }

  if (status === "anonymous") {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-brand">
            <span className="brand-mark">E</span>
            <span className="brand-name">
              epiqora<span>.</span>
              <small>AFRICA</small>
            </span>
          </div>

          <div className="auth-kicker">EARLY WARNING. INFORMED ACTION.</div>
          <h1>Sign in to Epiqora</h1>
          <p>
            Continue with your Epiqora account. We will open the workspace for
            an organization where you have active role assignments.
          </p>

          {actionError && (
            <p className="auth-error" role="alert">
              {actionError}
            </p>
          )}

          <button
            className="auth-primary-button"
            onClick={handleSignIn}
            disabled={signInPending}
          >
            {signInPending ? "Connecting..." : "Continue to sign in"}
          </button>

          <div className="auth-security-note">
            Authentication is securely handled by Epiqora&apos;s identity provider.
          </div>
        </section>
      </main>
    );
  }

  if (assignmentStatus === "loading") {
    return <AuthMessage title="Finding your assigned workspaces" loading />;
  }

  if (assignmentStatus === "error") {
    return (
      <AuthMessage
        title="Could not load your assigned workspaces"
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
        title="No active organization membership"
        message="Your account does not currently have an active organization membership. Contact your Epiqora administrator for assistance."
        action={
          <button className="auth-secondary-button" onClick={handleSignOut}>
            Sign out
          </button>
        }
      />
    );
  }

  const accessibleAssignments = assignments.filter(
    (assignment) =>
      assignment.roles.length > 0 &&
      assignment.permissions.length > 0,
  );

  if (accessibleAssignments.length === 0) {
    return (
      <AuthMessage
        title="Workspace access is pending"
        message="Your organization membership is active, but no effective role permissions are assigned yet. Ask your organization administrator to review your role assignment."
        action={
          <button className="auth-secondary-button" onClick={handleSignOut}>
            Sign out
          </button>
        }
      />
    );
  }

  if (accessibleAssignments.length === 1) {
    return <AuthMessage title="Opening your organization workspace" loading />;
  }

  return (
    <main className="auth-page">
      <section className="auth-card assignment-card">
        <div className="auth-brand">
          <span className="brand-mark">E</span>
          <span className="brand-name">
            epiqora<span>.</span>
            <small>AFRICA</small>
          </span>
        </div>

        <div className="auth-kicker">YOUR ORGANIZATIONS</div>
        <h1>Choose an organization</h1>
        <p>
          Your account has access to more than one organization. Choose where
          you want to continue. Your assigned roles and permissions will be
          combined in that organization&apos;s workspace.
        </p>

        <div className="assignment-options">
          {accessibleAssignments.map((assignment) => (
            <button
              className="assignment-option"
              key={assignment.membershipId}
              onClick={() =>
                router.push(
                  `/dashboard/org/${encodeURIComponent(assignment.organizationId)}`,
                )
              }
            >
              <span className="assignment-avatar">
                {assignment.organization.name.charAt(0).toUpperCase()}
              </span>

              <span className="assignment-copy">
                <strong>{assignment.organization.name}</strong>
                <small>{assignment.organization.code}</small>
                <small>
                  {assignment.roles.map((role) => role.name).join(", ")}
                </small>
              </span>

              <span className="assignment-arrow" aria-hidden="true">
                {"->"}
              </span>
            </button>
          ))}
        </div>

        <button className="auth-link-button" onClick={handleSignOut}>
          Sign out
        </button>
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
          <span className="brand-name">
            epiqora<span>.</span>
            <small>AFRICA</small>
          </span>
        </div>

        {loading && <div className="auth-spinner" aria-hidden="true" />}
        <h1>{title}</h1>
        {message && <p role="alert">{message}</p>}
        {action}
      </section>
    </main>
  );
}
