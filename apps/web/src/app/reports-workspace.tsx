"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  type SurveillanceReportItem,
  type County,
  type Disease,
  type SubCounty,
  fetchSurveillanceReports,
  fetchCounties,
  fetchDiseases,
  fetchSubCounties,
  createSurveillanceReport,
  reviewSurveillanceReport,
  type CreateReportInput,
} from "./api-client";

type Props = {
  organizationId: string;
  permissions: string[];
};

export default function ReportsWorkspace({ organizationId, permissions }: Props) {
  const canSubmit = permissions.includes("surveillance.submit");
  const canReview = permissions.includes("data_quality.review");

  const [reports, setReports] = useState<SurveillanceReportItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [periodTypeFilter, setPeriodTypeFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  const [diseases, setDiseases] = useState<Disease[]>([]);
  const [counties, setCounties] = useState<County[]>([]);
  const [subCounties, setSubCounties] = useState<SubCounty[]>([]);

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState<CreateReportInput>({
    diseaseId: "",
    countyId: "",
    subCountyId: "",
    facilityName: "",
    periodType: "WEEKLY",
    periodYear: 2026,
    periodUnit: 42,
    suspectedCases: 0,
    confirmedCases: 0,
    deaths: 0,
    hospitalizedCases: 0,
  });
  const [createError, setCreateError] = useState("");
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Review Modal
  const [reviewingReport, setReviewingReport] = useState<SurveillanceReportItem | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"VERIFIED" | "REJECTED">("VERIFIED");
  const [rejectionReason, setRejectionReason] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadReports() {
      setLoading(true);
      setError("");
      try {
        const [repRes, disRes, couRes] = await Promise.all([
          fetchSurveillanceReports(organizationId, {
            status: statusFilter || undefined,
            periodType: periodTypeFilter || undefined,
          }),
          fetchDiseases().catch(() => []),
          fetchCounties().catch(() => []),
        ]);
        if (active) {
          setReports(repRes.items || []);
          setTotal(repRes.total || 0);
          setDiseases(disRes || []);
          setCounties(couRes || []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load surveillance reports");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReports();
    return () => {
      active = false;
    };
  }, [organizationId, statusFilter, periodTypeFilter]);

  async function handleCountyChange(countyId: string) {
    setCreateForm((prev) => ({ ...prev, countyId, subCountyId: "" }));
    if (!countyId) {
      setSubCounties([]);
      return;
    }
    try {
      const subs = await fetchSubCounties(countyId);
      setSubCounties(subs);
    } catch {
      setSubCounties([]);
    }
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!createForm.diseaseId || !createForm.countyId) {
      setCreateError("Please select disease and county.");
      return;
    }
    setCreateSubmitting(true);
    setCreateError("");
    try {
      const newReport = await createSurveillanceReport(organizationId, {
        ...createForm,
        subCountyId: createForm.subCountyId || undefined,
        facilityName: createForm.facilityName || undefined,
        periodYear: Number(createForm.periodYear),
        periodUnit: Number(createForm.periodUnit),
        suspectedCases: Number(createForm.suspectedCases) || 0,
        confirmedCases: Number(createForm.confirmedCases) || 0,
        deaths: Number(createForm.deaths) || 0,
        hospitalizedCases: Number(createForm.hospitalizedCases) || 0,
      });
      setReports((prev) => [newReport, ...prev]);
      setTotal((prev) => prev + 1);
      setShowCreateModal(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to submit surveillance report");
    } finally {
      setCreateSubmitting(false);
    }
  }

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reviewingReport) return;
    if (reviewStatus === "REJECTED" && !rejectionReason.trim()) {
      setReviewError("Please provide a reason for rejection.");
      return;
    }
    setReviewSubmitting(true);
    setReviewError("");
    try {
      const updated = await reviewSurveillanceReport(organizationId, reviewingReport.id, {
        status: reviewStatus,
        rejectionReason: reviewStatus === "REJECTED" ? rejectionReason : undefined,
        notes: reviewNotes || undefined,
      });
      setReports((prev) =>
        prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      setReviewingReport(null);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Failed to complete report review");
    } finally {
      setReviewSubmitting(false);
    }
  }

  const verifiedCount = reports.filter((r) => r.status === "VERIFIED").length;
  const pendingCount = reports.filter((r) => r.status === "SUBMITTED").length;
  const rejectedCount = reports.filter((r) => r.status === "REJECTED").length;

  const filteredReports = reports.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      (r.disease?.name && r.disease.name.toLowerCase().includes(q)) ||
      (r.county?.name && r.county.name.toLowerCase().includes(q)) ||
      (r.subCounty?.name && r.subCounty.name.toLowerCase().includes(q)) ||
      `${r.periodYear}`.includes(q)
    );
  });

  return (
    <section className="organizations-workspace" aria-labelledby="reports-title">
      <div className="org-page-heading">
        <div>
          <div className="eyebrow">INTEGRATED DISEASE SURVEILLANCE <span>•</span> IDSR RETURNS</div>
          <h1 id="reports-title">Surveillance Reports</h1>
          <p className="page-subtitle">
            Periodic aggregate epidemiological reporting (Weekly / Monthly IDSR).
          </p>
        </div>
        {canSubmit && (
          <button
            className="primary-button"
            onClick={() => {
              setCreateForm({
                diseaseId: diseases[0]?.id || "",
                countyId: counties[0]?.id || "",
                subCountyId: "",
                facilityName: "",
                periodType: "WEEKLY",
                periodYear: 2026,
                periodUnit: 42,
                suspectedCases: 0,
                confirmedCases: 0,
                deaths: 0,
                hospitalizedCases: 0,
              });
              setCreateError("");
              setShowCreateModal(true);
            }}
          >
            <span aria-hidden="true">+</span> Submit IDSR report
          </button>
        )}
      </div>

      <div className="org-summary-grid">
        <article className="org-summary-card">
          <span className="org-summary-icon">▦</span>
          <div>
            <span>Total returns submitted</span>
            <strong>{total}</strong>
          </div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon active">✓</span>
          <div>
            <span>Verified returns</span>
            <strong>{verifiedCount}</strong>
          </div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon inactive">◷</span>
          <div>
            <span>Awaiting quality review</span>
            <strong>{pendingCount}</strong>
          </div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon danger">✕</span>
          <div>
            <span>Rejected returns</span>
            <strong>{rejectedCount}</strong>
          </div>
        </article>
      </div>

      <section className="org-directory panel-card" aria-label="Surveillance reports table">
        <div className="org-directory-heading">
          <div>
            <h2>Periodic Surveillance Directory</h2>
            <p>Epidemiological aggregate returns by disease and administrative jurisdiction.</p>
          </div>
          <span className="org-count">{filteredReports.length} shown</span>
        </div>

        <div className="org-toolbar">
          <label className="org-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search disease, county, or year..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search surveillance reports"
            />
          </label>

          <label className="org-filter push-right">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="SUBMITTED">Submitted (Pending Review)</option>
              <option value="VERIFIED">Verified</option>
              <option value="REJECTED">Rejected</option>
              <option value="DRAFT">Draft</option>
            </select>
          </label>

          <label className="org-filter">
            <span>Period Type</span>
            <select
              value={periodTypeFilter}
              onChange={(e) => setPeriodTypeFilter(e.target.value)}
            >
              <option value="">All period types</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="org-empty-state">
            <div className="auth-spinner" aria-hidden="true" />
            <p>Loading surveillance returns from API...</p>
          </div>
        ) : error ? (
          <div className="org-empty-state">
            <strong style={{ color: "#d9534f" }}>Could not load returns</strong>
            <p>{error}</p>
          </div>
        ) : filteredReports.length > 0 ? (
          <div className="org-table-wrap">
            <table className="org-table">
              <thead>
                <tr>
                  <th scope="col">Period</th>
                  <th scope="col">Pathogen</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Suspected</th>
                  <th scope="col">Confirmed</th>
                  <th scope="col">Deaths</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Period">
                      <span className="table-cell-primary">
                        {r.periodYear}-{r.periodType === "WEEKLY" ? `W${String(r.periodUnit).padStart(2, "0")}` : `M${String(r.periodUnit).padStart(2, "0")}`}
                      </span>
                      <span className="table-cell-sub">{r.periodType}</span>
                    </td>
                    <td data-label="Pathogen">
                      <span className="table-cell-primary">{r.disease?.name || "Pathogen"}</span>
                      {r.disease?.code && <span className="table-cell-sub">{r.disease.code}</span>}
                    </td>
                    <td data-label="Jurisdiction">
                      <span className="table-cell-primary">{r.county?.name || "County"}</span>
                      {r.subCounty?.name && (
                        <span className="table-cell-sub">{r.subCounty.name}</span>
                      )}
                    </td>
                    <td data-label="Suspected">
                      <strong>{r.suspectedCases}</strong>
                    </td>
                    <td data-label="Confirmed">
                      <strong>{r.confirmedCases}</strong>
                    </td>
                    <td data-label="Deaths">
                      <strong style={{ color: r.deaths > 0 ? "#b43d35" : "inherit" }}>
                        {r.deaths}
                      </strong>
                    </td>
                    <td data-label="Status">
                      <span
                        className={`org-status ${
                          r.status === "VERIFIED"
                            ? "is-active"
                            : r.status === "SUBMITTED"
                              ? "is-warning"
                              : r.status === "REJECTED"
                                ? "is-danger"
                                : "is-inactive"
                        }`}
                      >
                        <i /> {r.status}
                      </span>
                    </td>
                    <td data-label="Actions">
                      {canReview && r.status === "SUBMITTED" && (
                        <button
                          className="text-button"
                          onClick={() => {
                            setReviewingReport(r);
                            setReviewStatus("VERIFIED");
                            setRejectionReason("");
                            setReviewNotes("");
                            setReviewError("");
                          }}
                        >
                          Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="org-empty-state">
            <strong>No surveillance returns found</strong>
            <p>
              {total === 0
                ? "No periodic IDSR reports have been submitted yet for this organization."
                : "No returns match your selected filters."}
            </p>
          </div>
        )}
      </section>

      {/* CREATE REPORT MODAL */}
      {showCreateModal && (
        <div
          className="org-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <section
            className="org-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-report-title"
          >
            <div className="org-modal-heading">
              <div>
                <h2 id="create-report-title">Submit IDSR Surveillance Report</h2>
                <p>Enter periodic aggregate case numbers for disease monitoring.</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateSubmit}>
              <div className="form-grid-2">
                <label className="form-field">
                  <span>Disease / Pathogen <b>*</b></span>
                  <select
                    required
                    value={createForm.diseaseId}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, diseaseId: e.target.value })
                    }
                  >
                    <option value="">Select Pathogen</option>
                    {diseases.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span>County <b>*</b></span>
                  <select
                    required
                    value={createForm.countyId}
                    onChange={(e) => handleCountyChange(e.target.value)}
                  >
                    <option value="">Select County</option>
                    {counties.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {subCounties.length > 0 && (
                <label className="form-field">
                  <span>Sub-County</span>
                  <select
                    value={createForm.subCountyId || ""}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, subCountyId: e.target.value })
                    }
                  >
                    <option value="">Select Sub-County (Optional)</option>
                    {subCounties.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="form-grid-3">
                <label className="form-field">
                  <span>Period Type <b>*</b></span>
                  <select
                    value={createForm.periodType}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        periodType: e.target.value as "WEEKLY" | "MONTHLY",
                      })
                    }
                  >
                    <option value="WEEKLY">Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </label>

                <label className="form-field">
                  <span>Year <b>*</b></span>
                  <input
                    type="number"
                    min={2000}
                    max={2100}
                    required
                    value={createForm.periodYear}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, periodYear: Number(e.target.value) })
                    }
                  />
                </label>

                <label className="form-field">
                  <span>Unit (Week / Month) <b>*</b></span>
                  <input
                    type="number"
                    min={1}
                    max={createForm.periodType === "WEEKLY" ? 53 : 12}
                    required
                    value={createForm.periodUnit}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, periodUnit: Number(e.target.value) })
                    }
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-field">
                  <span>Suspected Cases</span>
                  <input
                    type="number"
                    min={0}
                    value={createForm.suspectedCases}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        suspectedCases: Number(e.target.value) || 0,
                      })
                    }
                  />
                </label>

                <label className="form-field">
                  <span>Confirmed Cases</span>
                  <input
                    type="number"
                    min={0}
                    value={createForm.confirmedCases}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        confirmedCases: Number(e.target.value) || 0,
                      })
                    }
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-field">
                  <span>Deaths</span>
                  <input
                    type="number"
                    min={0}
                    value={createForm.deaths}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        deaths: Number(e.target.value) || 0,
                      })
                    }
                  />
                </label>

                <label className="form-field">
                  <span>Hospitalized / Inpatients</span>
                  <input
                    type="number"
                    min={0}
                    value={createForm.hospitalizedCases}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        hospitalizedCases: Number(e.target.value) || 0,
                      })
                    }
                  />
                </label>
              </div>

              {createError && (
                <p className="org-form-error" role="alert">
                  {createError}
                </p>
              )}

              <div className="org-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={createSubmitting}
                >
                  {createSubmitting ? "Submitting..." : "Submit Return"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* REVIEW REPORT MODAL */}
      {reviewingReport && (
        <div
          className="org-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setReviewingReport(null);
          }}
        >
          <section
            className="org-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-report-title"
          >
            <div className="org-modal-heading">
              <div>
                <h2 id="review-report-title">Data Quality Review</h2>
                <p>
                  Review return for {reviewingReport.disease?.name} in {reviewingReport.county?.name} ({reviewingReport.periodYear}-W{reviewingReport.periodUnit}).
                </p>
              </div>
              <button
                className="modal-close"
                onClick={() => setReviewingReport(null)}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleReviewSubmit}>
              <div className="modal-info-box">
                <strong>Report Metrics:</strong> Suspected: {reviewingReport.suspectedCases} · Confirmed: {reviewingReport.confirmedCases} · Deaths: {reviewingReport.deaths}
              </div>

              <label className="form-field">
                <span>Verification Decision <b>*</b></span>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as "VERIFIED" | "REJECTED")}
                >
                  <option value="VERIFIED">Verify & Approve Return</option>
                  <option value="REJECTED">Reject Return for Quality Correction</option>
                </select>
              </label>

              {reviewStatus === "REJECTED" && (
                <label className="form-field">
                  <span>Rejection Reason <b>*</b></span>
                  <input
                    required
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g. Inconsistent case count with facility registers"
                  />
                </label>
              )}

              <label className="form-field">
                <span>Review / Verification Notes</span>
                <textarea
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Additional audit or epidemiological verification notes..."
                />
              </label>

              {reviewError && (
                <p className="org-form-error" role="alert">
                  {reviewError}
                </p>
              )}

              <div className="org-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setReviewingReport(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`primary-button ${reviewStatus === "REJECTED" ? "danger" : ""}`}
                  disabled={reviewSubmitting}
                >
                  {reviewSubmitting ? "Processing..." : reviewStatus === "VERIFIED" ? "Confirm Verification" : "Reject Return"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
