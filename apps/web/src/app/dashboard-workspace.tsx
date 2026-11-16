"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import OrganizationsWorkspace from "./organizations-workspace";
import { useAuth } from "./auth-provider";
import { fetchDashboardAssignments } from "./dashboard-context";
import { dashboardConfigs, type DashboardSlug } from "./dashboard-config";

type Props = {
  role: DashboardSlug;
  organizationId: string;
};

export default function DashboardWorkspace({ role, organizationId }: Props) {
  const router = useRouter();
  const { status, userName, getToken, logout } = useAuth();
  const assignmentKey = `${role}:${organizationId}`;
  const [authorization, setAuthorization] = useState<{
    key: string;
    error?: string;
  } | null>(null);
  const [activeNav, setActiveNav] = useState("Overview");
  const [signOutError, setSignOutError] = useState("");
  const content = dashboardConfigs[role];

  useEffect(() => {
    if (status === "loading") {
      return;
    }
    if (status !== "authenticated") {
      router.replace("/");
      return;
    }

    let active = true;

    async function verifyAssignment() {
      try {
        const token = await getToken();
        const assignments = await fetchDashboardAssignments(token);
        const hasAccess = assignments.some(
          (assignment) =>
            assignment.organizationId === organizationId &&
            assignment.role.code === content.code,
        );

        if (!active) {
          return;
        }
        if (!hasAccess) {
          router.replace("/");
          return;
        }
        setAuthorization({ key: assignmentKey });
      } catch (error) {
        if (active) {
          setAuthorization({
            key: assignmentKey,
            error:
              error instanceof Error
                ? error.message
                : "Could not verify this dashboard assignment.",
          });
        }
      }
    }

    void verifyAssignment();
    return () => {
      active = false;
    };
  }, [assignmentKey, content.code, getToken, organizationId, router, status]);

  async function handleSignOut() {
    try {
      await logout();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : "Could not sign out.",
      );
    }
  }

  const accessError =
    authorization?.key === assignmentKey ? authorization.error : undefined;
  const authorized =
    authorization?.key === assignmentKey && !authorization.error;

  if (status !== "authenticated" || !authorized) {
    return (
      <main className="auth-page">
        <section className="auth-card auth-message">
          <div className="auth-brand">
            <span className="brand-mark">E</span>
            <span className="brand-name">epiqora<span>.</span><small>AFRICA</small></span>
          </div>
          {accessError ? (
            <>
              <h1>Could not verify dashboard access</h1>
              <p role="alert">{accessError}</p>
              <button className="auth-secondary-button" onClick={() => router.replace("/")}>
                Return to sign in
              </button>
            </>
          ) : (
            <>
              <div className="auth-spinner" aria-hidden="true" />
              <h1>Verifying your role</h1>
            </>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Epiqora home">
          <span className="brand-mark">E</span>
          <span className="brand-name">epiqora<span>.</span><small>AFRICA</small></span>
        </Link>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-card">
          <div className="workspace-icon">{content.label.charAt(0)}</div>
          <div className="workspace-copy">
            <strong>{content.label}</strong>
            <span>Assigned organization</span>
          </div>
        </div>

        <div className="nav-label">MENU</div>
        <nav className="side-nav" aria-label="Main navigation">
          {content.nav.map((item, index) => (
            <button
              key={item}
              className={`nav-item ${activeNav === item ? "active" : ""}`}
              onClick={() => setActiveNav(item)}
              aria-label={item}
              aria-current={activeNav === item ? "page" : undefined}
            >
              <span className="nav-symbol">
                {["◫", "▤", "◎", "◷", "◇", "⌖"][index % 6]}
              </span>
              <span>{item}</span>
              {activeNav === item && <span className="active-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <strong>Need assistance?</strong>
            <p>Find guidance on using Epiqora.</p>
            <button onClick={() => setActiveNav("Help & support")}>
              Help centre <span>↗</span>
            </button>
          </div>
          <div className="profile">
            <div className="avatar">{(userName ?? "U").charAt(0).toUpperCase()}</div>
            <div className="profile-copy">
              <strong>{userName ?? "Signed-in user"}</strong>
              <span>{content.label}</span>
            </div>
            <button className="profile-signout" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
          {signOutError && <p className="sidebar-error" role="alert">{signOutError}</p>}
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            Epiqora <span>/</span> {content.label} <span>/</span>{" "}
            <strong>{activeNav}</strong>
          </div>
          <div className="topbar-actions">
            <span className="preview-indicator"><i /> ASSIGNED ROLE</span>
            <button className="top-signout" onClick={handleSignOut}>
              Sign out
            </button>
            <div className="top-avatar">{(userName ?? "U").charAt(0).toUpperCase()}</div>
          </div>
        </header>

        <div className="page-content">
          <div className="preview-notice">
            <span className="notice-icon">i</span>
            <p>
              <strong>Role access verified.</strong> Dashboard data integrations
              are being connected; metrics shown here are placeholders.
            </p>
          </div>

          {activeNav === "Organizations" && role === "institution-admin" ? (
            <OrganizationsWorkspace />
          ) : (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow">
                    {content.label.toUpperCase()} <span>•</span> KENYA
                  </div>
                  <h1>{activeNav === "Overview" ? content.title : activeNav}</h1>
                  <p className="page-subtitle">{content.subtitle}</p>
                </div>
                <div className="date-chip"><span>◷</span> Assigned workspace</div>
              </section>

              <section className="section-heading">
                <div>
                  <h2>Workspace snapshot</h2>
                  <p>Verified live metrics will appear here when connected.</p>
                </div>
                <span className="data-status"><i /> Awaiting API data</span>
              </section>

              <section className="metric-grid">
                {content.cards.map((card, index) => (
                  <article className="metric-card" key={card.label}>
                    <div className="metric-top">
                      <span className={`metric-icon metric-icon-${index}`}>
                        {["▤", "◎", "◷", "⌁"][index]}
                      </span>
                    </div>
                    <div className="metric-label">{card.label}</div>
                    <div className="metric-value">{card.value}</div>
                    <div className="metric-detail">{card.detail}</div>
                  </article>
                ))}
              </section>

              <section className="lower-grid">
                <article className="panel-card activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>{activeNav === "Overview" ? content.heading : activeNav}</h2>
                      <p>
                        {activeNav === "Overview"
                          ? content.description
                          : `The ${activeNav.toLowerCase()} workspace will be connected to authorized API operations.`}
                      </p>
                    </div>
                  </div>
                  <div className="activity-list">
                    {content.activities.map((activity, index) => (
                      <div className="activity-row" key={activity.title}>
                        <div className="activity-symbol">{`0${index + 1}`}</div>
                        <div className="activity-copy">
                          <strong>{activity.title}</strong>
                          <span>{activity.detail}</span>
                        </div>
                        <span className="activity-status">{activity.status}</span>
                      </div>
                    ))}
                  </div>
                </article>

                <article className="panel-card readiness-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Platform readiness</h2>
                      <p>Current integration status</p>
                    </div>
                    <span className="readiness-icon">⌁</span>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot ready" />
                    <span>Role assignment</span>
                    <strong>Verified</strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot pending" />
                    <span>API data integration</span>
                    <strong>Pending</strong>
                  </div>
                  <div className="readiness-item">
                    <span className="readiness-dot planned" />
                    <span>Predictive intelligence</span>
                    <strong>Planned</strong>
                  </div>
                  <div className="readiness-footnote">
                    Dashboard content is still a design preview; no live outbreak
                    metrics are displayed.
                  </div>
                </article>
              </section>

              <footer className="page-footer">
                <span>© 2026 Epiqora Africa</span>
                <span>Early warning. Informed action.</span>
                <span>Kenya first · Africa next</span>
              </footer>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
