"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "./auth-provider";
import {
  fetchDashboardAssignments,
  type DashboardAssignment,
} from "./dashboard-context";
import { fetchSurveillanceSummary, type SurveillanceSummary } from "./api-client";
import CasesWorkspace from "./cases-workspace";
import ReportsWorkspace from "./reports-workspace";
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
  permission?: string;
};

function buildNavigation(permissions: string[]): NavigationItem[] {
  const availableItems: NavigationItem[] = [
    { label: "Overview" },
    { label: "Case records", permission: "surveillance.read" },
    { label: "Surveillance reports", permission: "surveillance.read" },
    { label: "Members", permission: "memberships.read" },
    { label: "Roles & permissions", permission: "roles.read" },
    { label: "Audit activity", permission: "audit_logs.read" },
    { label: "Data quality", permission: "data_quality.read" },
    { label: "Intelligence", permission: "intelligence.read" },
    { label: "Outbreaks", permission: "outbreaks.read" },
    { label: "Analytics", permission: "analytics.read" },
  ];

  return availableItems.filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );
}

export default function DashboardWorkspace({ organizationId }: Props) {
  const router = useRouter();
  const { status, userName, getToken, logout } = useAuth();

  const [verification, setVerification] = useState<VerificationState>(null);
  const [activeNav, setActiveNav] = useState("Overview");
  const [signOutError, setSignOutError] = useState("");

  const [accessToken, setAccessToken] = useState<string>("");
  const [summary, setSummary] = useState<SurveillanceSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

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
        const token = await getToken();
        if (!active) return;
        setAccessToken(token);

        const assignments = await fetchDashboardAssignments(token);

        if (!active) {
          return;
        }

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

        // Load surveillance summary if user has read permission
        if (assignment.permissions.includes("surveillance.read")) {
          setSummaryLoading(true);
          fetchSurveillanceSummary(token, organizationId)
            .then((data) => {
              if (active) setSummary(data);
            })
            .catch(() => {})
            .finally(() => {
              if (active) setSummaryLoading(false);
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
  }, [getToken, organizationId, router, status]);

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
    verification?.organizationId === organizationId
      ? verification
      : null;

  if (status !== "authenticated" || !currentVerification) {
    return (
      <WorkspaceMessage
        title="Verifying organization access"
        loading
      />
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
          <button
            className="auth-secondary-button"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        }
      />
    );
  }

  const assignment = currentVerification.assignment;
  const organization = assignment.organization;
  const navigation = buildNavigation(assignment.permissions);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Epiqora home">
          <span className="brand-mark">E</span>
          <span className="brand-name">
            epiqora<span>.</span>
            <small>AFRICA</small>
          </span>
        </Link>

        <div className="workspace-label">WORKSPACE</div>

        <div className="workspace-card">
          <div className="workspace-icon">
            {organization.name.charAt(0).toUpperCase()}
          </div>
          <div className="workspace-copy">
            <strong>{organization.name}</strong>
            <span>{organization.code}</span>
          </div>
        </div>

        <div className="nav-label">MENU</div>

        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item, index) => (
            <button
              key={item.label}
              className={`nav-item ${
                activeNav === item.label ? "active" : ""
              }`}
              onClick={() => setActiveNav(item.label)}
              aria-current={activeNav === item.label ? "page" : undefined}
            >
              <span className="nav-symbol">
                {String(index + 1).padStart(2, "0")}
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
            <strong>Need assistance?</strong>
            <p>Find guidance on using Epiqora.</p>
            <button onClick={() => setActiveNav("Help & support")}>
              Help centre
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
            <span className="preview-indicator">
              <i /> ACCESS VERIFIED
            </span>
            <button className="top-signout" onClick={handleSignOut}>
              Sign out
            </button>
            <div className="top-avatar">
              {(userName ?? "U").charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="page-content">
          <div className="preview-notice">
            <span className="notice-icon">i</span>
            <p>
              <strong>Organization workspace active.</strong> Role-based
              permissions and operational surveillance data are connected live
              to the Epiqora API.
            </p>
          </div>

          {activeNav === "Case records" &&
          assignment.permissions.includes("surveillance.read") ? (
            <CasesWorkspace
              token={accessToken}
              organizationId={organizationId}
              permissions={assignment.permissions}
            />
          ) : activeNav === "Surveillance reports" &&
            assignment.permissions.includes("surveillance.read") ? (
            <ReportsWorkspace
              token={accessToken}
              organizationId={organizationId}
              permissions={assignment.permissions}
            />
          ) : activeNav === "Members" &&
            assignment.permissions.includes("memberships.read") ? (
            <MembersWorkspace
              token={accessToken}
              organizationId={organizationId}
            />
          ) : activeNav === "Roles & permissions" &&
            assignment.permissions.includes("roles.read") ? (
            <RolesWorkspace
              token={accessToken}
              organizationId={organizationId}
            />
          ) : activeNav === "Organizations" ? (
            <OrganizationsWorkspace />
          ) : activeNav === "Overview" ? (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">
                    EPIQORA WORKSPACE <span>/</span> KENYA
                  </div>
                  <h1>Organization overview</h1>
                  <p className="page-subtitle">
                    Live epidemiological returns and surveillance indicators for {organization.name}.
                  </p>
                </div>

                <div className="date-chip">Organization workspace</div>
              </section>

              <section className="section-heading">
                <div>
                  <h2>Operational surveillance snapshot</h2>
                  <p>Verified information returned by the Epiqora API.</p>
                </div>
                <span className="data-status">
                  <i style={{ background: summary ? "#0b8b83" : "#d3a24b" }} />{" "}
                  {summary ? "Live data connected" : summaryLoading ? "Loading..." : "Context verified"}
                </span>
              </section>

              <section className="metric-grid">
                {assignment.permissions.includes("surveillance.read") && summary ? (
                  <>
                    <article className="metric-card">
                      <div className="metric-label">Total case records</div>
                      <div className="metric-value">{summary.totalCases}</div>
                      <div className="metric-detail">
                        {summary.activeCases} active under treatment
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-label">IDSR reports</div>
                      <div className="metric-value">{summary.totalReports}</div>
                      <div className="metric-detail">
                        {summary.pendingReports} awaiting quality review
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-label">Monitored pathogens</div>
                      <div className="metric-value">{summary.totalDiseases}</div>
                      <div className="metric-detail">
                        WHO & Africa CDC priority catalogue
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-label">Geographic hubs</div>
                      <div className="metric-value">{summary.totalCounties}</div>
                      <div className="metric-detail">
                        Kenya counties configured
                      </div>
                    </article>
                  </>
                ) : (
                  <>
                    <article className="metric-card">
                      <div className="metric-label">Membership</div>
                      <div className="metric-value">Active</div>
                      <div className="metric-detail">
                        Active organization membership
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-label">Assigned roles</div>
                      <div className="metric-value">
                        {assignment.roles.length}
                      </div>
                      <div className="metric-detail">
                        Roles assigned to this membership
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-label">Effective permissions</div>
                      <div className="metric-value">
                        {assignment.permissions.length}
                      </div>
                      <div className="metric-detail">
                        Permissions returned by the backend
                      </div>
                    </article>

                    <article className="metric-card">
                      <div className="metric-label">Operational data</div>
                      <div className="metric-value">
                        {assignment.permissions.includes("surveillance.read")
                          ? summaryLoading
                            ? "Loading..."
                            : "Connected"
                          : "Restricted"}
                      </div>
                      <div className="metric-detail">
                        {assignment.permissions.includes("surveillance.read")
                          ? "Surveillance data connected"
                          : "Requires surveillance.read"}
                      </div>
                    </article>
                  </>
                )}
              </section>

              <section className="lower-grid">
                <article className="panel-card activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Assigned roles</h2>
                      <p>All roles assigned to this organization membership.</p>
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
                        <span className="activity-status">Assigned</span>
                      </div>
                    ))}
                  </div>
                </article>

                <article className="panel-card readiness-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Workspace readiness</h2>
                      <p>Current integration status</p>
                    </div>
                  </div>

                  <div className="readiness-item">
                    <span className="readiness-dot ready" />
                    <span>Authentication</span>
                    <strong>Verified</strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot ready" />
                    <span>Organization membership</span>
                    <strong>Verified</strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot ready" />
                    <span>Effective permissions</span>
                    <strong>Verified</strong>
                  </div>
                  <div className="readiness-item">
                    <span className={`readiness-dot ${summary ? "ready" : "pending"}`} />
                    <span>Surveillance API data</span>
                    <strong>{summary ? "Live" : "Connected"}</strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot planned" />
                    <span>Predictive intelligence</span>
                    <strong>Planned</strong>
                  </div>
                </article>
              </section>
            </>
          ) : (
            <section className="panel-card activity-panel">
              <div className="panel-heading">
                <div>
                  <h2>{activeNav}</h2>
                  <p>
                    Your effective permissions allow access to this workspace
                    section.
                  </p>
                </div>
              </div>

              <div className="preview-notice">
                <span className="notice-icon">i</span>
                <p>
                  This section&apos;s frontend data view and workflows are scheduled for the next milestone.
                </p>
              </div>
            </section>
          )}

          <footer className="page-footer">
            <span>2026 Epiqora Africa</span>
            <span>Early warning. Informed action.</span>
            <span>Kenya first - Africa next</span>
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
