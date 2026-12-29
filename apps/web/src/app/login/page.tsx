"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../auth-provider";
import {
  fetchDashboardAssignments,
  type DashboardAssignment,
} from "../dashboard-context";

type AssignmentStatus = "loading" | "ready" | "error";

const REMEMBERED_EMAIL_KEY = "epiqora.remembered_email";

export default function LoginPage() {
  const router = useRouter();
  const { status, error: authError, login, logout } = useAuth();
  const [assignments, setAssignments] = useState<DashboardAssignment[]>([]);
  const [assignmentStatus, setAssignmentStatus] =
    useState<AssignmentStatus>("loading");
  const [assignmentError, setAssignmentError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(false);
  const [showResetHelp, setShowResetHelp] = useState(false);
  const [signInPending, setSignInPending] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
        if (savedEmail) {
          setEmail(savedEmail);
          setRememberEmail(true);
        }
      } catch {
        // Ignore storage access errors in restricted browser contexts.
      }
    });
  }, []);

  useEffect(() => {
    if (status !== "authenticated") {
      return;
    }

    let active = true;

    async function loadAssignments() {
      setAssignmentStatus("loading");
      setAssignmentError("");

      try {
        const result = await fetchDashboardAssignments();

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
  }, [router, status]);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSignInPending(true);
    setActionError("");

    try {
      try {
        if (rememberEmail && email.trim()) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        // Ignore storage access errors.
      }

      await login(email, password);
      setPassword("");
    } catch (loginError) {
      setActionError(
        loginError instanceof Error
          ? loginError.message
          : "Could not sign in with those credentials.",
      );
    } finally {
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
    return <AuthMessage title="Checking your Epiqora session" loading />;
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
      <main className="login-shell">
        <div className="login-ambient-glow" aria-hidden="true" />

        <LoginTopBar />

        <div className="login-stage">
          <section className="login-hero" aria-label="Epiqora overview">
            <div className="login-eyebrow">
              <span className="login-eyebrow-dot" aria-hidden="true" />
              <span>EARLY WARNING. INFORMED ACTION.</span>
            </div>

            <h1>
              Outbreak intelligence,
              <br />
              in sharper focus.
            </h1>

            <p className="login-hero-copy">
              A unified workspace for disease surveillance, county readiness,
              and coordinated public health response across Kenya and Africa.
            </p>

            <div className="login-sculpture-wrap" aria-hidden="true">
              <div className="login-sculpture-glow" />
              <svg
                className="login-sculpture-svg"
                viewBox="0 0 420 260"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient
                    id="torus-outer"
                    x1="58"
                    y1="38"
                    x2="358"
                    y2="228"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                    <stop offset="22%" stopColor="#cbe4f6" stopOpacity="0.78" />
                    <stop offset="52%" stopColor="#3985C6" stopOpacity="0.46" />
                    <stop offset="78%" stopColor="#6ee0b1" stopOpacity="0.68" />
                    <stop offset="100%" stopColor="#eefcf6" stopOpacity="0.94" />
                  </linearGradient>
                  <linearGradient
                    id="torus-core"
                    x1="112"
                    y1="62"
                    x2="306"
                    y2="206"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#0f2538" stopOpacity="0.86" />
                    <stop offset="48%" stopColor="#3985C6" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="#16A36A" stopOpacity="0.72" />
                  </linearGradient>
                  <linearGradient
                    id="torus-rim"
                    x1="78"
                    y1="56"
                    x2="334"
                    y2="196"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                    <stop offset="40%" stopColor="#ffffff" stopOpacity="0.16" />
                    <stop offset="75%" stopColor="#3985C6" stopOpacity="0.75" />
                    <stop offset="100%" stopColor="#16A36A" stopOpacity="0.9" />
                  </linearGradient>
                  <filter
                    id="glass-shadow"
                    x="10"
                    y="0"
                    width="400"
                    height="260"
                    filterUnits="userSpaceOnUse"
                  >
                    <feDropShadow
                      dx="0"
                      dy="18"
                      stdDeviation="16"
                      floodColor="#03080e"
                      floodOpacity="0.75"
                    />
                  </filter>
                </defs>

                <g
                  transform="rotate(-16 210 132)"
                  filter="url(#glass-shadow)"
                >
                  <ellipse
                    cx="210"
                    cy="132"
                    rx="136"
                    ry="78"
                    stroke="url(#torus-outer)"
                    strokeWidth="48"
                  />
                  <ellipse
                    cx="210"
                    cy="132"
                    rx="136"
                    ry="78"
                    stroke="url(#torus-core)"
                    strokeWidth="24"
                  />
                  <ellipse
                    cx="206"
                    cy="126"
                    rx="148"
                    ry="86"
                    stroke="url(#torus-rim)"
                    strokeWidth="2"
                  />
                  <ellipse
                    cx="214"
                    cy="138"
                    rx="116"
                    ry="62"
                    stroke="#ffffff"
                    strokeOpacity="0.22"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M84 114 C122 64, 246 54, 324 94"
                    stroke="#ffffff"
                    strokeOpacity="0.74"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M114 192 C180 218, 276 208, 326 164"
                    stroke="#5eead4"
                    strokeOpacity="0.48"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </g>
              </svg>
            </div>

            <div className="login-hero-tagline">
              <span className="login-tagline-line" aria-hidden="true" />
              <span>Less noise, faster institutional action.</span>
            </div>
          </section>

          <section className="login-glass-card" aria-label="Sign in form">
            <div className="login-card-badge" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>

            <h2>Welcome back.</h2>
            <p className="login-card-subtitle">
              Sign in to your institutional Epiqora workspace.
            </p>

            <form className="login-form" onSubmit={handleSignIn}>
              <div className="login-field">
                <label htmlFor="login-email">Email address</label>
                <div className="login-input-wrap">
                  <span className="login-input-icon" aria-hidden="true">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="2" y="4" width="20" height="16" rx="3" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                  </span>
                  <input
                    id="login-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="officer@institution.org"
                  />
                </div>
              </div>

              <div className="login-field">
                <label htmlFor="login-password">Password</label>
                <div className="login-input-wrap">
                  <span className="login-input-icon" aria-hidden="true">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2.5" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="login-utility-row">
                <label className="login-checkbox">
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(event) => setRememberEmail(event.target.checked)}
                  />
                  <span>Remember email</span>
                </label>

                <button
                  type="button"
                  className="login-text-trigger"
                  onClick={() => setShowResetHelp((prev) => !prev)}
                >
                  Forgot password?
                </button>
              </div>

              {showResetHelp && (
                <div className="login-inline-info" role="status">
                  Password resets are issued by your organization
                  administrator. Contact your institutional focal point or{" "}
                  <Link href="/accept-invitation">accept a new invitation</Link>.
                </div>
              )}

              {actionError && (
                <p className="login-error" role="alert">
                  {actionError}
                </p>
              )}

              <button
                type="submit"
                className="login-primary-btn"
                disabled={signInPending}
              >
                <span>{signInPending ? "Signing in..." : "Sign in"}</span>
                <span aria-hidden="true">&#8594;</span>
              </button>
            </form>

            <div className="login-divider">
              <span>or access via</span>
            </div>

            <Link href="/accept-invitation" className="login-secondary-btn">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M19 8v6M22 11h-6" />
              </svg>
              <span>Accept organization invitation</span>
            </Link>

            <p className="login-switch-note">
              New to the platform?{" "}
              <Link href="/">Platform overview</Link>
            </p>

            <div className="login-security-box">
              <div className="login-security-title">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>INSTITUTIONAL SESSION SECURITY</span>
              </div>
              <div className="login-security-row">
                <span>Session</span>
                <strong>HttpOnly Cookie Auth</strong>
              </div>
              <div className="login-security-row">
                <span>Integrity</span>
                <strong>CSRF Token Protected</strong>
              </div>
            </div>
          </section>
        </div>

        <LoginFooter />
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
          <button
            type="button"
            className="login-secondary-btn login-compact-btn"
            onClick={handleSignOut}
          >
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
          <button
            type="button"
            className="login-secondary-btn login-compact-btn"
            onClick={handleSignOut}
          >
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
          <button
            type="button"
            className="login-secondary-btn login-compact-btn"
            onClick={handleSignOut}
          >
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
    <main className="login-shell">
      <div className="login-ambient-glow" aria-hidden="true" />
      <LoginTopBar />

      <div className="login-center-stage">
        <section
          className="login-glass-card login-assignment-card"
          aria-label="Choose an organization"
        >
          <div className="login-card-kicker">YOUR ORGANIZATIONS</div>
          <h1>Choose an organization</h1>
          <p className="login-card-subtitle">
            Your account has access to more than one organization. Choose where
            you want to continue. Your assigned roles and permissions will be
            combined in that organization&apos;s workspace.
          </p>

          <div className="login-assignment-options">
            {accessibleAssignments.map((assignment) => (
              <button
                type="button"
                className="login-assignment-option"
                key={assignment.membershipId}
                onClick={() =>
                  router.push(
                    `/dashboard/org/${encodeURIComponent(assignment.organizationId)}`,
                  )
                }
              >
                <span className="login-assignment-avatar">
                  {assignment.organization.name.charAt(0).toUpperCase()}
                </span>

                <span className="login-assignment-copy">
                  <strong>{assignment.organization.name}</strong>
                  <small>{assignment.organization.code}</small>
                  <small>
                    {assignment.roles.map((role) => role.name).join(", ")}
                  </small>
                </span>

                <span className="login-assignment-arrow" aria-hidden="true">
                  &#8594;
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="login-secondary-btn"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </section>
      </div>

      <LoginFooter />
    </main>
  );
}

function LoginTopBar() {
  return (
    <header className="login-topbar">
      <Link className="login-brand-pill" href="/" aria-label="Epiqora home">
        <span className="login-logo-surface">
          <Image
            src="/epiqora-logo.png"
            alt="Epiqora Africa — Outbreak Intelligence"
            width={1536}
            height={1024}
            priority
            className="login-brand-image"
          />
        </span>
      </Link>

      <div className="login-topbar-actions">
        <span className="login-help-muted">Need a hand?</span>
        <Link href="/#platform" className="login-topbar-link">
          <span>Platform guide</span>
          <span aria-hidden="true">&#8599;</span>
        </Link>
      </div>
    </header>
  );
}

function LoginFooter() {
  return (
    <footer className="login-footer">
      <span>&copy; 2026 Epiqora Africa. Institutional Outbreak Intelligence.</span>
      <div className="login-footer-links">
        <Link href="/">Overview</Link>
        <Link href="/accept-invitation">Accept invitation</Link>
        <span className="login-region-pill">Kenya &amp; Regional</span>
      </div>
    </footer>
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
    <main className="login-shell">
      <div className="login-ambient-glow" aria-hidden="true" />
      <LoginTopBar />

      <div className="login-center-stage">
        <section className="login-glass-card login-message-card">
          {loading && <div className="login-spinner" aria-hidden="true" />}
          <h1>{title}</h1>
          {message && (
            <p className="login-card-subtitle" role="alert">
              {message}
            </p>
          )}
          {action}
        </section>
      </div>

      <LoginFooter />
    </main>
  );
}
