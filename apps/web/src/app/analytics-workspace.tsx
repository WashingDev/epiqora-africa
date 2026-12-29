"use client";

import { useEffect, useState } from "react";
import { fetchAnalytics, type AnalyticsSummary } from "./api-client";

type Props = {
  organizationId: string;
};

function formatMonth(value: string): string {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;

  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "2-digit",
  }).format(new Date(year, month - 1, 1));
}

function formatGeneratedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail?: string;
}) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span className="metric-label">{label}</span>
      </div>
      <div className="metric-value">{value.toLocaleString()}</div>
      {detail && <p className="metric-detail">{detail}</p>}
    </article>
  );
}

function BreakdownPanel({
  title,
  description,
  items,
}: {
  title: string;
  description?: string;
  items: Array<{ label: string; value: number }>;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);

  return (
    <section className="panel-card">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <strong>{total.toLocaleString()}</strong>
      </div>

      <div className="panel-body">
        {items.map((item) => (
          <div
            key={item.label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              padding: "10px 0",
              borderBottom: "1px solid var(--border)",
            }}
          >
            <span>{item.label}</span>
            <strong>{item.value.toLocaleString()}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AnalyticsWorkspace({ organizationId }: Props) {
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);


  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const result = await fetchAnalytics(organizationId);
        if (active) setAnalytics(result);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load analytics.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();

    return () => {
      active = false;
    };
  }, [organizationId, refreshKey]);

  const hasVerifiedCases = (analytics?.summary.totalVerifiedCases ?? 0) > 0;
  const maximumMonthlyCases = Math.max(
    1,
    ...(analytics?.monthlyTrend.map((item) => item.totalCases) ?? []),
  );
  return (
    <section className="organizations-workspace" aria-labelledby="analytics-title">
      <div className="org-page-heading">
        <div>
          <div className="eyebrow">
            EPIDEMIOLOGICAL SURVEILLANCE <span>•</span> INSTITUTIONAL INTELLIGENCE
          </div>
          <h1 id="analytics-title">Analytics</h1>
          <p className="page-subtitle">
            Verified case trends, disease distribution, outcomes, and data-quality indicators.
          </p>
        </div>

        <button
          type="button"
          className="primary-button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh analytics"}
        </button>
      </div>
      {error && (
        <div className="alert-banner is-error" role="alert">
          <span className="notice-icon">!</span>
          <div className="alert-banner-content">
            <strong>Analytics could not be loaded</strong>
            <p>{error}</p>
            <button
              type="button"
              className="auth-secondary-button"
              onClick={() => setRefreshKey((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {loading && !analytics ? (
        <section className="panel-card" aria-live="polite">
          <p>Loading organization analytics...</p>
        </section>
      ) : analytics ? (
        <>
          <div className="section-heading">
            <div>
              <h2>Verified case overview</h2>
              <p>Only verified case records contribute to epidemiological totals.</p>
            </div>
            <span className="data-status">
              Updated {formatGeneratedAt(analytics.generatedAt)}
            </span>
          </div>

          <div className="metric-grid">
            <MetricCard
              label="Verified cases"
              value={analytics.summary.totalVerifiedCases}
              detail="Reviewed and verified records"
            />
            <MetricCard
              label="Laboratory confirmed"
              value={analytics.summary.labConfirmedCases}
              detail="Lab-confirmed indicator"
            />
            <MetricCard
              label="Deaths"
              value={analytics.outcomes.deaths}
              detail="Verified case outcomes"
            />
            <MetricCard
              label="Active under treatment"
              value={analytics.outcomes.activeUnderTreatment}
              detail="Verified case outcomes"
            />
          </div>

          {!hasVerifiedCases && (
            <div className="alert-banner is-info" role="status">
              <span className="notice-icon">i</span>
              <div className="alert-banner-content">
                <strong>No verified case data yet</strong>
                <p>
                  Epidemiological breakdowns will populate when case records
                  have been reviewed and verified. Data-quality counts remain
                  available below.
                </p>
              </div>
            </div>
          )}

          <div className="section-heading">
            <div>
              <h2>Case classification and outcomes</h2>
              <p>Breakdown of verified case records.</p>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
              gap: 16,
              marginBottom: 20,
            }}
          >
            <BreakdownPanel
              title="Classification"
              items={[
                { label: "Suspected", value: analytics.classification.suspected },
                { label: "Probable", value: analytics.classification.probable },
                { label: "Confirmed", value: analytics.classification.confirmed },
                { label: "Discarded", value: analytics.classification.discarded },
              ]}
            />
            <BreakdownPanel
              title="Outcomes"
              items={[
                {
                  label: "Active under treatment",
                  value: analytics.outcomes.activeUnderTreatment,
                },
                { label: "Recovered", value: analytics.outcomes.recovered },
                { label: "Deaths", value: analytics.outcomes.deaths },
                { label: "Referred", value: analytics.outcomes.referred },
                { label: "Unknown", value: analytics.outcomes.unknown },
              ]}
            />
          </div>

          <div className="section-heading">
            <div>
              <h2>Data quality</h2>
              <p>Review status across all organization case records.</p>
            </div>
          </div>

          <div className="metric-grid">
            <MetricCard label="Pending review" value={analytics.dataQuality.pending} />
            <MetricCard label="Verified" value={analytics.dataQuality.verified} />
            <MetricCard label="Rejected" value={analytics.dataQuality.rejected} />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
              gap: 16,
              marginTop: 20,
            }}
          >
            <section className="panel-card">
              <div className="panel-heading">
                <div>
                  <h2>Cases by disease</h2>
                  <p>Verified records grouped by disease.</p>
                </div>
              </div>
              <div className="panel-body">
                {analytics.byDisease.length === 0 ? (
                  <p>No verified disease data available.</p>
                ) : (
                  analytics.byDisease.map((item) => (
                    <div
                      key={item.diseaseId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "10px 0",
                        borderBottom: "1px solid var(--border)",
                      }}
                    >
                      <span>
                        <strong>{item.diseaseName}</strong>
                        <small style={{ display: "block", color: "var(--muted)" }}>
                          {item.diseaseCode}
                        </small>
                      </span>
                      <strong>{item.totalCases.toLocaleString()}</strong>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="panel-card">
              <div className="panel-heading">
                <div>
                  <h2>Cases by county</h2>
                  <p>Verified records grouped by county.</p>
                </div>
              </div>
              <div className="panel-body">
                {analytics.byCounty.length === 0 ? (
                  <p>No verified county data available.</p>
                ) : (
                  analytics.byCounty.map((item) => (
                    <div
                      key={item.countyId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "10px 0",
                        borderBottom: "1px solid var(--border)",
                      }}
                    >
                      <span>
                        <strong>{item.countyName}</strong>
                        <small style={{ display: "block", color: "var(--muted)" }}>
                          {item.countyCode}
                        </small>
                      </span>
                      <strong>{item.totalCases.toLocaleString()}</strong>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <section className="panel-card" style={{ marginTop: 20 }}>
            <div className="panel-heading">
              <div>
                <h2>Monthly case trend</h2>
                <p>Verified cases by reporting month over the latest 12 calendar months.</p>
              </div>
            </div>
            <div className="panel-body">
              {analytics.monthlyTrend.length === 0 ? (
                <p>No monthly trend data available.</p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(12, minmax(34px, 1fr))",
                    gap: 8,
                    overflowX: "auto",
                    paddingBottom: 8,
                  }}
                >
                  {analytics.monthlyTrend.map((item) => (
                    <div
                      key={item.month}
                      title={`${formatMonth(item.month)}: ${item.totalCases} verified cases`}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 8,
                        minWidth: 34,
                      }}
                    >
                      <strong style={{ fontSize: 12 }}>
                        {item.totalCases.toLocaleString()}
                      </strong>
                      <div
                        style={{
                          height: 120,
                          width: "100%",
                          display: "flex",
                          alignItems: "flex-end",
                          background: "var(--surface-muted, #f0f5f4)",
                          borderRadius: 6,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: "100%",
                            height: `${(item.totalCases / maximumMonthlyCases) * 100}%`,
                            minHeight: item.totalCases > 0 ? 3 : 0,
                            background: "var(--teal)",
                            borderRadius: "6px 6px 0 0",
                          }}
                        />
                      </div>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>
                        {formatMonth(item.month)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      ) : !error ? (
        <section className="panel-card">
          <p>No analytics data is available.</p>
        </section>
      ) : null}
    </section>
  );
}