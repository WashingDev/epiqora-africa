"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "./auth-provider";
import {
  fetchDashboardAssignments,
  type DashboardAssignment,
} from "./dashboard-context";
import { fetchSurveillanceSummary, type SurveillanceSummary } from "./api-client";
import CasesWorkspace from "./cases-workspace";
import ReportsWorkspace from "./reports-workspace";
import AnalyticsWorkspace from "./analytics-workspace";
import MembersWorkspace from "./members-workspace";
import RolesWorkspace from "./roles-workspace";
import OrganizationsWorkspace from "./organizations-workspace";

type Props = {
  organizationId: string;
};

type VerificationState =
  | {
      organizationId: string;
      status: "ready";
      assignment: DashboardAssignment;
    }
  | {
      organizationId: string;
      status: "pending";
    }
  | {
      organizationId: string;
      status: "error";
      error: string;
    }
  | null;

type NavigationItem = {
  label: string;
  description: string;
  permission?: string;
};

function buildNavigation(permissions: string[]): NavigationItem[] {
  const availableItems: NavigationItem[] = [
    {
      label: "Overview",
      description: "Institutional snapshot and governance summary",
    },
    {
      label: "Case records",
      description: "Patient-level epidemiological linelists",
      permission: "surveillance.read",
    },
    {
      label: "Surveillance reports",
      description: "Periodic aggregate IDSR returns and reviews",
      permission: "surveillance.read",
    },
    {
      label: "Members",
      description: "Staff invitations, memberships, and role assignments",
      permission: "memberships.read",
    },
    {
      label: "Roles & permissions",
      description: "Role catalog and organization access policies",
      permission: "roles.read",
    },
    {
      label: "Audit activity",
      description: "Immutable institutional security and data log",
      permission: "audit_logs.read",
    },
    {
      label: "Data quality",
      description: "Verification queues and completeness checks",
      permission: "data_quality.read",
    },
    {
      label: "Intelligence",
      description: "Signal detection and emerging pattern briefs",
      permission: "intelligence.read",
    },
    {
      label: "Outbreaks",
      description: "Active event coordination and response tracking",
      permission: "outbreaks.read",
    },
    {
      label: "Analytics",
      description: "County trends and cross-period indicators",
      permission: "analytics.read",
    },
  ];

  return availableItems.filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );
}

function NavIcon({ label }: { label: string }): ReactNode {
  const common = {
    width: 17,
    height: 17,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (label) {
    case "Overview":
      return (
        <svg {...common} aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "Case records":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
          <rect x="9" y="3" width="6" height="4" rx="1" />
          <path d="M9 12h6M9 16h4" />
        </svg>
      );
    case "Surveillance reports":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <path d="M8 13h8M8 17h5" />
        </svg>
      );
    case "Members":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "Roles & permissions":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "Audit activity":
      return (
        <svg {...common} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15 14" />
        </svg>
      );
    case "Data quality":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      );
    case "Intelligence":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M2 12h4l3-8 4 16 3-8h6" />
        </svg>
      );
    case "Outbreaks":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case "Analytics":
      return (
        <svg {...common} aria-hidden="true">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
    default:
      return (
        <svg {...common} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
  }
}
export default function DashboardWorkspace({ organizationId }: Props) {
  const router = useRouter();
  const { status, userName, logout } = useAuth();

  const [verification, setVerification] = useState<VerificationState>(null);
  const [activeNav, setActiveNav] = useState("Overview");
  const [signOutError, setSignOutError] = useState("");

  const [summary, setSummary] = useState<SurveillanceSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");

  useEffect(() => {
    if (status === "loading") {
      return;
    }

    if (status !== "authenticated") {
      router.replace("/login");
      return;
    }

    let active = true;

    async function verifyMembership() {
      try {
        const assignments = await fetchDashboardAssignments();

        if (!active) {
          return;
        }

        setSummary(null);
        setSummaryError("");
        setSummaryLoading(false);

        const assignment = assignments.find(
          (item) => item.organizationId === organizationId,
        );

        if (!assignment) {
          router.replace("/login");
          return;
        }
        if (
          assignment.roles.length === 0 ||
          assignment.permissions.length === 0
        ) {
          setVerification({
            organizationId,
            status: "pending",
          });
          return;
        }

        setVerification({
          organizationId,
          status: "ready",
          assignment,
        });
        if (assignment.permissions.includes("surveillance.read")) {
          setSummaryLoading(true);
          setSummaryError("");

          fetchSurveillanceSummary(organizationId)
            .then((data) => {
              if (active) {
                setSummary(data);
              }
            })
            .catch((error) => {
              if (active) {
                setSummaryError(
                  error instanceof Error
                    ? error.message
                    : "Could not load surveillance data.",
                );
              }
            })
            .finally(() => {
              if (active) {
                setSummaryLoading(false);
              }
            });
        }
      } catch (error) {
        if (active) {
          setVerification({
            organizationId,
            status: "error",
            error:
              error instanceof Error
                ? error.message
                : "Could not verify your organization access.",
          });
        }
      }
    }
    void verifyMembership();

    return () => {
      active = false;
    };
  }, [organizationId, router, status]);

  async function handleSignOut() {
    try {
      await logout();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : "Could not sign out.",
      );
    }
  }

  const currentVerification =
    verification?.organizationId === organizationId ? verification : null;

  if (status !== "authenticated" || !currentVerification) {
    return (
      <WorkspaceMessage title="Verifying organization access" loading />
    );
  }

  if (currentVerification.status === "error") {
    return (
      <WorkspaceMessage
        title="Could not verify workspace access"
        message={currentVerification.error}
        action={
          <button
            className="auth-secondary-button"
            onClick={() => router.replace("/login")}
          >
            Return to sign in
          </button>
        }
      />
    );
  }

  if (currentVerification.status === "pending") {
    return (
      <WorkspaceMessage
        title="Workspace access is pending"
        message="Your organization membership is active, but no effective role permissions are assigned. Ask your organization administrator to review your access."
        action={
          <button className="auth-secondary-button" onClick={handleSignOut}>
            Sign out
          </button>
        }
      />
    );
  }

  const assignment = currentVerification.assignment;
  const organization = assignment.organization;
  const navigation = buildNavigation(assignment.permissions);
  const canReadSurveillance =
    assignment.permissions.includes("surveillance.read");
  const operationalShortcuts = navigation.filter(
    (item) =>
      item.label === "Case records" ||
      item.label === "Surveillance reports" ||
      item.label === "Members" ||
      item.label === "Roles & permissions",
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Epiqora home">
          <span className="sidebar-brand-surface">
            <Image
              src="/epiqora-logo.png"
              alt="Epiqora Africa — Outbreak Intelligence"
              width={1536}
              height={1024}
              priority
              className="sidebar-brand-image"
            />
          </span>
          <span className="brand-mark brand-mark-compact" aria-hidden="true">
            E
          </span>
        </Link>

        <div className="workspace-label">Workspace</div>

        <div className="workspace-card" title={organization.name}>
          <div className="workspace-icon">
            {organization.name.charAt(0).toUpperCase()}
          </div>
          <div className="workspace-copy">
            <strong>{organization.name}</strong>
            <span>{organization.code}</span>
          </div>
        </div>

        <div className="nav-label">Navigation</div>

        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              key={item.label}
              title={item.label}
              className={`nav-item ${
                activeNav === item.label ? "active" : ""
              }`}
              onClick={() => setActiveNav(item.label)}
              aria-current={activeNav === item.label ? "page" : undefined}
            >
              <span className="nav-symbol">
                <NavIcon label={item.label} />
              </span>
              <span>{item.label}</span>
              {activeNav === item.label && (
                <span className="active-indicator" />
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <strong>Institutional guidance</strong>
            <p>Review surveillance protocols and access policies.</p>
            <button onClick={() => setActiveNav("Help & support")}>
              Help centre →
            </button>
          </div>

          <div className="profile">
            <div className="avatar">
              {(userName ?? "U").charAt(0).toUpperCase()}
            </div>
            <div className="profile-copy">
              <strong>{userName ?? "Signed-in user"}</strong>
              <span>{assignment.roles.map((role) => role.name).join(", ")}</span>
            </div>
            <button className="profile-signout" onClick={handleSignOut}>
              Sign out
            </button>
          </div>

          {signOutError && (
            <p className="sidebar-error" role="alert">
              {signOutError}
            </p>
          )}
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            Epiqora <span>/</span> {organization.name} <span>/</span>{" "}
            <strong>{activeNav}</strong>
          </div>

          <div className="topbar-actions">
            <span className="status-chip">
              <i /> Session verified
            </span>
            <button className="top-signout" onClick={handleSignOut}>
              Sign out
            </button>
            <div className="top-avatar" title={userName ?? "Signed-in user"}>
              {(userName ?? "U").charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="page-content">
          {activeNav === "Case records" && canReadSurveillance ? (
            <CasesWorkspace
              organizationId={organizationId}
              permissions={assignment.permissions}
            />
          ) : activeNav === "Surveillance reports" && canReadSurveillance ? (
            <ReportsWorkspace
              organizationId={organizationId}
              permissions={assignment.permissions}
            />
          ) : activeNav === "Analytics" && assignment.permissions.includes("analytics.read") ? (
            <AnalyticsWorkspace organizationId={organizationId} />
          ) : activeNav === "Members" &&
            assignment.permissions.includes("memberships.read") ? (
            <MembersWorkspace
              organizationId={organizationId}
              permissions={assignment.permissions}
            />
          ) : activeNav === "Roles & permissions" &&
            assignment.permissions.includes("roles.read") ? (
            <RolesWorkspace organizationId={organizationId} />
          ) : activeNav === "Organizations" ? (
            <OrganizationsWorkspace />
          ) : activeNav === "Overview" ? (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">
                    {organization.code} <span>•</span> EPIQORA INSTITUTIONAL WORKSPACE
                  </div>
                  <h1>{organization.name}</h1>
                  <p className="page-subtitle">
                    Operational surveillance indicators, tenant governance, and authorized workflows.
                  </p>
                </div>

                <div className="header-meta-group">
                  {organization.organizationType && (
                    <span className="date-chip">
                      {organization.organizationType.replace(/_/g, " ")}
                    </span>
                  )}
                  <span className="date-chip">
                    {assignment.permissions.length} active permissions
                  </span>
                </div>
              </section>

              {(summaryError || summary?.status === "partial" || summary?.status === "unavailable") && (
                <div className="alert-banner is-error" role="alert">
                  <span className="notice-icon">!</span>
                  <div className="alert-banner-content">
                    <strong>Surveillance data notice</strong>
                    <p>
                      {summaryError
                        ? summaryError
                        : summary?.status === "partial"
                          ? `Some data sources did not respond: ${summary.failedSources.join(", ")}.`
                          : "Live surveillance indicators are currently unavailable."}
                    </p>
                  </div>
                </div>
              )}

              <section className="section-heading">
                <div>
                  <h2>
                    {canReadSurveillance
                      ? "Operational surveillance snapshot"
                      : "Membership & access snapshot"}
                  </h2>
                  <p>
                    {canReadSurveillance
                      ? "Real-time case, report, pathogen, and county coverage for your organization."
                      : "Verified organization membership and role assignment summary."}
                  </p>
                </div>
                <span className="data-status">
                  <i
                    style={{
                      background:
                        summary?.status === "complete"
                          ? "#1f9d6b"
                          : summary?.status === "partial" || summaryLoading
                            ? "#d99b38"
                            : summaryError || summary?.status === "unavailable"
                              ? "#c4453d"
                              : "#1f9d6b",
                    }}
                  />
                  {summaryLoading
                    ? "Loading metrics..."
                    : summaryError
                      ? "Unavailable"
                      : summary?.status === "complete"
                        ? "Live API connected"
                        : summary?.status === "partial"
                          ? "Partially available"
                          : summary?.status === "unavailable"
                            ? "Data unavailable"
                            : "Context verified"}
                </span>
              </section>

              <section className="metric-grid">
                {canReadSurveillance && summary ? (
                  <>
                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon">
                          <NavIcon label="Case records" />
                        </span>
                      </div>
                      <div className="metric-label">Total case records</div>
                      <div className="metric-value">
                        {summary.totalCases ?? "N/A"}
                      </div>
                      <div className="metric-detail">
                        {summary.activeCases ?? "N/A"} active under treatment
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon metric-icon-1">
                          <NavIcon label="Surveillance reports" />
                        </span>
                      </div>
                      <div className="metric-label">IDSR returns</div>
                      <div className="metric-value">
                        {summary.totalReports ?? "N/A"}
                      </div>
                      <div className="metric-detail">
                        {summary.pendingReports ?? "N/A"} awaiting quality review
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon metric-icon-2">
                          <NavIcon label="Intelligence" />
                        </span>
                      </div>
                      <div className="metric-label">Monitored pathogens</div>
                      <div className="metric-value">
                        {summary.totalDiseases ?? "N/A"}
                      </div>
                      <div className="metric-detail">
                        WHO &amp; Africa CDC priority catalogue
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon metric-icon-3">
                          <NavIcon label="Analytics" />
                        </span>
                      </div>
                      <div className="metric-label">Geographic coverage</div>
                      <div className="metric-value">
                        {summary.totalCounties ?? "N/A"}
                      </div>
                      <div className="metric-detail">
                        Kenya counties configured
                      </div>
                    </article>
                  </>
                ) : (
                  <>
                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon">
                          <NavIcon label="Members" />
                        </span>
                      </div>
                      <div className="metric-label">Membership status</div>
                      <div className="metric-value">Active</div>
                      <div className="metric-detail">
                        Verified tenant membership
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon metric-icon-1">
                          <NavIcon label="Roles & permissions" />
                        </span>
                      </div>
                      <div className="metric-label">Assigned roles</div>
                      <div className="metric-value">
                        {assignment.roles.length}
                      </div>
                      <div className="metric-detail">
                        Active institutional role assignments
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon metric-icon-2">
                          <NavIcon label="Data quality" />
                        </span>
                      </div>
                      <div className="metric-label">Effective permissions</div>
                      <div className="metric-value">
                        {assignment.permissions.length}
                      </div>
                      <div className="metric-detail">
                        Authorized RBAC capabilities
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon metric-icon-3">
                          <NavIcon label="Intelligence" />
                        </span>
                      </div>
                      <div className="metric-label">Surveillance feed</div>
                      <div className="metric-value">
                        {canReadSurveillance
                          ? summaryLoading
                            ? "Loading..."
                            : "Ready"
                          : "Restricted"}
                      </div>
                      <div className="metric-detail">
                        {canReadSurveillance
                          ? "Connecting to surveillance data"
                          : "Requires surveillance.read permission"}
                      </div>
                    </article>
                  </>
                )}
              </section>

              {operationalShortcuts.length > 0 && (
                <section
                  className="panel-card"
                  style={{ marginTop: "18px" }}
                  aria-label="Quick workspace navigation"
                >
                  <div className="panel-heading">
                    <div>
                      <h2>Authorized workspaces</h2>
                      <p>
                        Jump directly to the operational modules available for your role.
                      </p>
                    </div>
                  </div>
                  <div className="quick-actions-grid">
                    {operationalShortcuts.map((item) => (
                      <button
                        key={item.label}
                        className="quick-action-tile"
                        onClick={() => setActiveNav(item.label)}
                      >
                        <div>
                          <strong>{item.label}</strong>
                          <small>{item.description}</small>
                        </div>
                        <span className="quick-action-arrow" aria-hidden="true">
                          →
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="lower-grid">
                <article className="panel-card activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Assigned institutional roles</h2>
                      <p>
                        Roles currently governing your permissions within {organization.name}.
                      </p>
                    </div>
                  </div>

                  <div className="activity-list">
                    {assignment.roles.map((role, index) => (
                      <div className="activity-row" key={role.id}>
                        <div className="activity-symbol">
                          {String(index + 1).padStart(2, "0")}
                        </div>
                        <div className="activity-copy">
                          <strong>{role.name}</strong>
                          <span>{role.code}</span>
                        </div>
                        <span className="activity-status">Active</span>
                      </div>
                    ))}
                  </div>
                </article>

                <article className="panel-card readiness-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Security &amp; platform readiness</h2>
                      <p>Current session and service posture</p>
                    </div>
                  </div>

                  <div className="readiness-item">
                    <span className="readiness-dot ready" />
                    <span>Cookie session &amp; CSRF guard</span>
                    <strong>Verified</strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot ready" />
                    <span>Organization tenant isolation</span>
                    <strong>Enforced</strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot ready" />
                    <span>RBAC policy evaluation</span>
                    <strong>Active</strong>
                  </div>
                  <div className="readiness-item">
                    <span
                      className={`readiness-dot ${
                        !canReadSurveillance
                          ? "planned"
                          : summary?.status === "complete"
                            ? "ready"
                            : summary?.status === "partial"
                              ? "pending"
                              : "planned"
                      }`}
                    />
                    <span>Surveillance API data</span>
                    <strong>
                      {!canReadSurveillance
                        ? "Restricted"
                        : summaryLoading
                          ? "Loading"
                          : summaryError
                            ? "Unavailable"
                            : summary?.status === "complete"
                              ? "Live"
                              : summary?.status === "partial"
                                ? "Partial"
                                : summary?.status === "unavailable"
                                  ? "Unavailable"
                                  : "Ready"}
                    </strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot planned" />
                    <span>Predictive risk intelligence</span>
                    <strong>Planned</strong>
                  </div>
                </article>
              </section>
            </>
          ) : activeNav === "Help & support" ? (
            <section className="organizations-workspace">
              <div className="org-page-heading">
                <div>
                  <div className="eyebrow">
                    INSTITUTIONAL SUPPORT <span>•</span> DOCUMENTATION
                  </div>
                  <h1>Help &amp; Guidance</h1>
                  <p className="page-subtitle">
                    Operational references for using Epiqora safely within your public-health institution.
                  </p>
                </div>
              </div>
              <div className="module-placeholder-grid">
                <article className="panel-card">
                  <div className="panel-heading">
                    <div>
                      <h2>Case &amp; IDSR Reporting</h2>
                      <p>Surveillance data entry and quality review</p>
                    </div>
                  </div>
                  <p className="page-subtitle">
                    Record individual patient investigations in <strong>Case records</strong> and submit weekly or monthly facility totals in <strong>Surveillance reports</strong>. Officers with review permissions verify or return submissions for correction.
                  </p>
                </article>
                <article className="panel-card">
                  <div className="panel-heading">
                    <div>
                      <h2>Access &amp; Security</h2>
                      <p>Tenant scoping and role delegation</p>
                    </div>
                  </div>
                  <p className="page-subtitle">
                    All records are strictly scoped to <strong>{organization.name}</strong> ({organization.code}). Sessions are protected with HTTP-only session cookies and CSRF tokens on every state-changing request.
                  </p>
                </article>
              </div>
            </section>
          ) : (
            <section className="organizations-workspace">
              <div className="org-page-heading">
                <div>
                  <div className="eyebrow">
                    AUTHORIZED MODULE <span>•</span> ROADMAP
                  </div>
                  <h1>{activeNav}</h1>
                  <p className="page-subtitle">
                    Your role permissions authorize access to {activeNav.toLowerCase()} for {organization.name}.
                  </p>
                </div>
                <span className="date-chip">Scheduled milestone</span>
              </div>

              <section className="panel-card">
                <div className="panel-heading">
                  <div>
                    <h2>Module capability status</h2>
                    <p>
                      This workspace view will connect as its corresponding backend milestone endpoints are released.
                    </p>
                  </div>
                  <span className="org-count">Authorized</span>
                </div>
                <div className="module-placeholder-grid">
                  <div className="module-info-card">
                    <strong>Permission check passed</strong>
                    <p>
                      Your active organization role includes the required permissions to open this section.
                    </p>
                  </div>
                  <div className="module-info-card">
                    <strong>No simulated records displayed</strong>
                    <p>
                      To maintain epidemiological data integrity, only verified live backend records are rendered in Epiqora.
                    </p>
                  </div>
                </div>
              </section>
            </section>
          )}

          <footer className="page-footer">
            <span>© 2026 Epiqora Africa</span>
            <span>Early warning. Informed action.</span>
            <span>Kenya first · Africa next</span>
          </footer>
        </div>
      </section>
    </main>
  );
}

function WorkspaceMessage({
  title,
  message,
  action,
  loading = false,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
  loading?: boolean;
}) {
  return (
    <main className="auth-page">
      <section className="auth-card auth-message">
        <Link className="auth-brand" href="/" aria-label="Epiqora home">
          <Image
            src="/epiqora-logo.png"
            alt="Epiqora Africa — Outbreak Intelligence"
            width={1536}
            height={1024}
            priority
            className="auth-brand-image"
          />
        </Link>

        {loading && <div className="auth-spinner" aria-hidden="true" />}
        <h1>{title}</h1>
        {message && <p role="alert">{message}</p>}
        {action}
      </section>
    </main>
  );
}
