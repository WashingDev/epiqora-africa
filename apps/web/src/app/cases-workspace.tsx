"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  type CaseRecordItem,
  type County,
  type Disease,
  type SubCounty,
  fetchCaseRecords,
  fetchCounties,
  fetchDiseases,
  fetchSubCounties,
  createCaseRecord,
  updateCaseRecord,
  type CreateCaseInput,
} from "./api-client";

type Props = {
  token: string;
  organizationId: string;
  permissions: string[];
};

type ClassificationType = "SUSPECTED" | "PROBABLE" | "CONFIRMED" | "DISCARDED";
type OutcomeType = "ACTIVE_UNDER_TREATMENT" | "RECOVERED" | "DECEASED" | "REFERRED" | "UNKNOWN";

export default function CasesWorkspace({ token, organizationId, permissions }: Props) {
  const canSubmit = permissions.includes("surveillance.submit");

  const [cases, setCases] = useState<CaseRecordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filterClassification, setFilterClassification] = useState<string>("");
  const [filterOutcome, setFilterOutcome] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  const [diseases, setDiseases] = useState<Disease[]>([]);
  const [counties, setCounties] = useState<County[]>([]);
  const [subCounties, setSubCounties] = useState<SubCounty[]>([]);

  // Create Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState<CreateCaseInput>({
    caseTrackingId: "",
    diseaseId: "",
    countyId: "",
    subCountyId: "",
    facilityName: "",
    ageYears: undefined,
    sex: "UNKNOWN",
    symptomOnsetDate: new Date().toISOString().slice(0, 10),
    reportingDate: new Date().toISOString().slice(0, 10),
    classification: "SUSPECTED",
    outcome: "ACTIVE_UNDER_TREATMENT",
    labConfirmed: false,
    notes: "",
  });
  const [createError, setCreateError] = useState("");
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Edit / Update Modal state
  const [editingCase, setEditingCase] = useState<CaseRecordItem | null>(null);
  const [editClassification, setEditClassification] = useState<ClassificationType>("SUSPECTED");
  const [editOutcome, setEditOutcome] = useState<OutcomeType>("ACTIVE_UNDER_TREATMENT");
  const [editLabConfirmed, setEditLabConfirmed] = useState(false);
  const [editNotes, setEditNotes] = useState("");
  const [editError, setEditError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      setError("");
      try {
        const [casesRes, diseasesRes, countiesRes] = await Promise.all([
          fetchCaseRecords(token, organizationId, {
            classification: filterClassification || undefined,
            outcome: filterOutcome || undefined,
          }),
          fetchDiseases(token).catch(() => []),
          fetchCounties(token).catch(() => []),
        ]);
        if (active) {
          setCases(casesRes.items || []);
          setTotal(casesRes.total || 0);
          setDiseases(diseasesRes || []);
          setCounties(countiesRes || []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load case records");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [token, organizationId, filterClassification, filterOutcome]);

  // Handle county change in create form to load sub-counties
  async function handleCountyChange(countyId: string) {
    setCreateForm((prev) => ({ ...prev, countyId, subCountyId: "" }));
    if (!countyId) {
      setSubCounties([]);
      return;
    }
    try {
      const subs = await fetchSubCounties(token, countyId);
      setSubCounties(subs);
    } catch {
      setSubCounties([]);
    }
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!createForm.caseTrackingId || !createForm.diseaseId || !createForm.countyId) {
      setCreateError("Please fill in tracking ID, pathogen and county.");
      return;
    }
    setCreateSubmitting(true);
    setCreateError("");
    try {
      const newCase = await createCaseRecord(token, organizationId, {
        ...createForm,
        subCountyId: createForm.subCountyId || undefined,
        facilityName: createForm.facilityName || undefined,
        ageYears: createForm.ageYears ? Number(createForm.ageYears) : undefined,
      });
      setCases((prev) => [newCase, ...prev]);
      setTotal((prev) => prev + 1);
      setShowCreateModal(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to record case");
    } finally {
      setCreateSubmitting(false);
    }
  }

  function openEditModal(caseItem: CaseRecordItem) {
    setEditingCase(caseItem);
    setEditClassification(caseItem.classification);
    setEditOutcome(caseItem.outcome);
    setEditLabConfirmed(!!caseItem.labConfirmed);
    setEditNotes(caseItem.notes || "");
    setEditError("");
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingCase) return;
    setEditSubmitting(true);
    setEditError("");
    try {
      const updated = await updateCaseRecord(token, organizationId, editingCase.id, {
        classification: editClassification,
        outcome: editOutcome,
        labConfirmed: editLabConfirmed,
        notes: editNotes || undefined,
      });
      setCases((prev) =>
        prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      setEditingCase(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update case record");
    } finally {
      setEditSubmitting(false);
    }
  }

  const filteredCases = cases.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.caseTrackingId.toLowerCase().includes(q) ||
      (c.disease?.name && c.disease.name.toLowerCase().includes(q)) ||
      (c.county?.name && c.county.name.toLowerCase().includes(q)) ||
      (c.facilityName && c.facilityName.toLowerCase().includes(q))
    );
  });

  return (
    <section className="organizations-workspace" aria-labelledby="cases-title">
      <div className="org-page-heading">
        <div>
          <div className="eyebrow">EPIDEMIOLOGICAL SURVEILLANCE <span>•</span> LINELISTS</div>
          <h1 id="cases-title">Case Records</h1>
          <p className="page-subtitle">
            Organization-scoped case linelist surveillance and individual patient tracking.
          </p>
        </div>
        {canSubmit && (
          <button
            className="primary-button"
            onClick={() => {
              setCreateForm({
                caseTrackingId: `CASE-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
                diseaseId: diseases[0]?.id || "",
                countyId: counties[0]?.id || "",
                subCountyId: "",
                facilityName: "",
                ageYears: 25,
                sex: "UNKNOWN",
                symptomOnsetDate: new Date().toISOString().slice(0, 10),
                reportingDate: new Date().toISOString().slice(0, 10),
                classification: "SUSPECTED",
                outcome: "ACTIVE_UNDER_TREATMENT",
                labConfirmed: false,
                notes: "",
              });
              setCreateError("");
              setShowCreateModal(true);
            }}
          >
            <span aria-hidden="true">+</span> Record new case
          </button>
        )}
      </div>

      <div className="org-summary-grid">
        <article className="org-summary-card">
          <span className="org-summary-icon">▦</span>
          <div>
            <span>Total recorded cases</span>
            <strong>{total}</strong>
          </div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon active">✓</span>
          <div>
            <span>Active in treatment</span>
            <strong>{cases.filter((c) => c.outcome === "ACTIVE_UNDER_TREATMENT").length}</strong>
          </div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon inactive">◷</span>
          <div>
            <span>Lab confirmed</span>
            <strong>{cases.filter((c) => c.labConfirmed).length}</strong>
          </div>
        </article>
      </div>

      <section className="org-directory panel-card" aria-label="Case records linelist">
        <div className="org-directory-heading">
          <div>
            <h2>Surveillance Linelist</h2>
            <p>Pseudonymized clinical investigation records.</p>
          </div>
          <span className="org-count">{filteredCases.length} shown</span>
        </div>

        <div className="org-toolbar">
          <label className="org-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search case ID, disease, county..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search cases"
            />
          </label>

          <label className="org-filter">
            <span>Classification</span>
            <select
              value={filterClassification}
              onChange={(e) => setFilterClassification(e.target.value)}
            >
              <option value="">All classifications</option>
              <option value="SUSPECTED">Suspected</option>
              <option value="PROBABLE">Probable</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="DISCARDED">Discarded</option>
            </select>
          </label>

          <label className="org-filter">
            <span>Outcome</span>
            <select
              value={filterOutcome}
              onChange={(e) => setFilterOutcome(e.target.value)}
            >
              <option value="">All outcomes</option>
              <option value="ACTIVE_UNDER_TREATMENT">Active in treatment</option>
              <option value="RECOVERED">Recovered</option>
              <option value="DECEASED">Deceased</option>
              <option value="REFERRED">Referred</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="org-empty-state">
            <div className="auth-spinner" aria-hidden="true" />
            <p>Loading live case records from API...</p>
          </div>
        ) : error ? (
          <div className="org-empty-state">
            <strong style={{ color: "#d9534f" }}>Could not load cases</strong>
            <p>{error}</p>
          </div>
        ) : filteredCases.length > 0 ? (
          <div className="org-table-wrap">
            <table className="org-table">
              <thead>
                <tr>
                  <th scope="col">Case ID</th>
                  <th scope="col">Pathogen</th>
                  <th scope="col">Location</th>
                  <th scope="col">Patient</th>
                  <th scope="col">Classification</th>
                  <th scope="col">Outcome</th>
                  <th scope="col">Reported</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCases.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Case ID">
                      <strong>{c.caseTrackingId}</strong>
                      {c.facilityName && <small style={{ display: "block", color: "#82919a" }}>{c.facilityName}</small>}
                    </td>
                    <td data-label="Pathogen">
                      <span>{c.disease?.name || "Unknown Pathogen"}</span>
                      {c.disease?.code && <small style={{ display: "block", color: "#82919a" }}>{c.disease.code}</small>}
                    </td>
                    <td data-label="Location">
                      <span>{c.county?.name || "County"}</span>
                      {c.subCounty?.name && (
                        <small style={{ display: "block", color: "#82919a" }}>{c.subCounty.name}</small>
                      )}
                    </td>
                    <td data-label="Patient">
                      <span>
                        {c.ageYears !== undefined ? `${c.ageYears}y` : "Age —"},{" "}
                        {c.sex || "Unknown"}
                      </span>
                    </td>
                    <td data-label="Classification">
                      <span
                        className={`org-status ${
                          c.classification === "CONFIRMED"
                            ? "is-active"
                            : c.classification === "DISCARDED"
                            ? "is-inactive"
                            : ""
                        }`}
                      >
                        <i /> {c.classification}
                      </span>
                    </td>
                    <td data-label="Outcome">
                      <span
                        className={`org-status ${
                          c.outcome === "RECOVERED"
                            ? "is-active"
                            : c.outcome === "DECEASED"
                            ? "is-inactive"
                            : ""
                        }`}
                      >
                        {c.outcome.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td data-label="Reported">
                      {new Date(c.reportingDate).toLocaleDateString("en-KE", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td data-label="Actions">
                      {canSubmit && (
                        <button
                          className="text-button"
                          onClick={() => openEditModal(c)}
                        >
                          Update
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
            <strong>No case records found</strong>
            <p>
              {cases.length === 0
                ? "No case records have been reported yet for this organization."
                : "No case records match your current filter criteria."}
            </p>
          </div>
        )}
      </section>

      {/* CREATE CASE MODAL */}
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
            aria-labelledby="create-case-title"
          >
            <div className="org-modal-heading">
              <div>
                <h2 id="create-case-title">Record Surveillance Case</h2>
                <p>Register a new patient investigation case.</p>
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
              <label className="form-field">
                <span>Case Tracking ID <b>*</b></span>
                <input
                  required
                  value={createForm.caseTrackingId}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, caseTrackingId: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. CASE-2026-0042"
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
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

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <label className="form-field">
                  <span>Facility Name</span>
                  <input
                    value={createForm.facilityName || ""}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, facilityName: e.target.value })
                    }
                    placeholder="e.g. Kenyatta National Hospital"
                  />
                </label>

                <label className="form-field">
                  <span>Age (Years)</span>
                  <input
                    type="number"
                    min={0}
                    max={130}
                    value={createForm.ageYears ?? ""}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        ageYears: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="e.g. 34"
                  />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <label className="form-field">
                  <span>Sex</span>
                  <select
                    value={createForm.sex}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        sex: e.target.value as CreateCaseInput["sex"],
                      })
                    }
                  >
                    <option value="UNKNOWN">Unknown</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </label>

                <label className="form-field">
                  <span>Classification</span>
                  <select
                    value={createForm.classification}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        classification: e.target.value as CreateCaseInput["classification"],
                      })
                    }
                  >
                    <option value="SUSPECTED">Suspected</option>
                    <option value="PROBABLE">Probable</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="DISCARDED">Discarded</option>
                  </select>
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <label className="form-field">
                  <span>Symptom Onset Date <b>*</b></span>
                  <input
                    type="date"
                    required
                    value={createForm.symptomOnsetDate}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, symptomOnsetDate: e.target.value })
                    }
                  />
                </label>

                <label className="form-field">
                  <span>Reporting Date <b>*</b></span>
                  <input
                    type="date"
                    required
                    value={createForm.reportingDate}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, reportingDate: e.target.value })
                    }
                  />
                </label>
              </div>

              <label className="org-active-toggle" style={{ marginTop: "10px" }}>
                <input
                  type="checkbox"
                  checked={createForm.labConfirmed}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, labConfirmed: e.target.checked })
                  }
                />
                <span>
                  <strong>Laboratory Confirmed</strong>
                  <small>Check if positive laboratory test result is verified.</small>
                </span>
              </label>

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
                  {createSubmitting ? "Submitting..." : "Submit Case Record"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* EDIT CASE MODAL */}
      {editingCase && (
        <div
          className="org-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditingCase(null);
          }}
        >
          <section
            className="org-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-case-title"
          >
            <div className="org-modal-heading">
              <div>
                <h2 id="edit-case-title">Update Case: {editingCase.caseTrackingId}</h2>
                <p>Reclassify or update the clinical outcome of this investigation.</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setEditingCase(null)}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleEditSubmit}>
              <label className="form-field">
                <span>Case Classification <b>*</b></span>
                <select
                  value={editClassification}
                  onChange={(e) => setEditClassification(e.target.value as ClassificationType)}
                >
                  <option value="SUSPECTED">Suspected</option>
                  <option value="PROBABLE">Probable</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="DISCARDED">Discarded</option>
                </select>
              </label>

              <label className="form-field">
                <span>Clinical Outcome <b>*</b></span>
                <select
                  value={editOutcome}
                  onChange={(e) => setEditOutcome(e.target.value as OutcomeType)}
                >
                  <option value="ACTIVE_UNDER_TREATMENT">Active under treatment</option>
                  <option value="RECOVERED">Recovered</option>
                  <option value="DECEASED">Deceased</option>
                  <option value="REFERRED">Referred</option>
                  <option value="UNKNOWN">Unknown</option>
                </select>
              </label>

              <label className="org-active-toggle" style={{ margin: "10px 0" }}>
                <input
                  type="checkbox"
                  checked={editLabConfirmed}
                  onChange={(e) => setEditLabConfirmed(e.target.checked)}
                />
                <span>
                  <strong>Lab Confirmed</strong>
                  <small>Verify laboratory diagnostic evidence.</small>
                </span>
              </label>

              <label className="form-field">
                <span>Investigation / Clinical Notes</span>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Record clinical observations, contact tracing or response notes..."
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    border: "1px solid #e6ecef",
                    borderRadius: "6px",
                    fontSize: "11px",
                    fontFamily: "inherit",
                  }}
                />
              </label>

              {editError && (
                <p className="org-form-error" role="alert">
                  {editError}
                </p>
              )}

              <div className="org-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditingCase(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={editSubmitting}
                >
                  {editSubmitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
