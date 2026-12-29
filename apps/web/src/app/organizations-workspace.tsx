"use client";

import { FormEvent, useMemo, useState } from "react";

type OrganizationType =
  | "NATIONAL_HEALTH_AUTHORITY"
  | "COUNTY_HEALTH_DEPARTMENT"
  | "HOSPITAL"
  | "LABORATORY"
  | "PUBLIC_HEALTH_INSTITUTE"
  | "RESEARCH_INSTITUTION"
  | "NGO"
  | "OTHER";

type Organization = {
  id: string;
  name: string;
  code: string;
  organizationType: OrganizationType;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type OrganizationForm = Pick<
  Organization,
  "name" | "code" | "organizationType" | "isActive"
>;

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

const organizationTypes: { value: OrganizationType; label: string }[] = [
  { value: "NATIONAL_HEALTH_AUTHORITY", label: "National health authority" },
  { value: "COUNTY_HEALTH_DEPARTMENT", label: "County health department" },
  { value: "HOSPITAL", label: "Hospital" },
  { value: "LABORATORY", label: "Laboratory" },
  { value: "PUBLIC_HEALTH_INSTITUTE", label: "Public health institute" },
  { value: "RESEARCH_INSTITUTION", label: "Research institution" },
  { value: "NGO", label: "NGO" },
  { value: "OTHER", label: "Other" },
];

const initialOrganizations: Organization[] = [
  {
    id: "org-moh-ke",
    name: "Ministry of Health",
    code: "MOH-KE",
    organizationType: "NATIONAL_HEALTH_AUTHORITY",
    isActive: true,
    createdAt: "2026-10-28T08:30:00.000Z",
    updatedAt: "2026-11-12T10:15:00.000Z",
  },
  {
    id: "org-nairobi-county",
    name: "Nairobi City County Health Department",
    code: "NBI-CHD",
    organizationType: "COUNTY_HEALTH_DEPARTMENT",
    isActive: true,
    createdAt: "2026-10-21T11:00:00.000Z",
    updatedAt: "2026-11-10T09:00:00.000Z",
  },
  {
    id: "org-kemri",
    name: "Kenya Medical Research Institute",
    code: "KEMRI",
    organizationType: "RESEARCH_INSTITUTION",
    isActive: true,
    createdAt: "2026-10-15T07:45:00.000Z",
    updatedAt: "2026-10-15T07:45:00.000Z",
  },
  {
    id: "org-sample-lab",
    name: "Regional Reference Laboratory",
    code: "RRL-KE",
    organizationType: "LABORATORY",
    isActive: false,
    createdAt: "2026-09-30T14:20:00.000Z",
    updatedAt: "2026-10-05T13:10:00.000Z",
  },
];

const emptyForm: OrganizationForm = {
  name: "",
  code: "",
  organizationType: "COUNTY_HEALTH_DEPARTMENT",
  isActive: true,
};

function formatType(type: OrganizationType) {
  return organizationTypes.find((option) => option.value === type)?.label ?? type;
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function OrganizationsWorkspace() {
  const [organizations, setOrganizations] = useState(initialOrganizations);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [editingOrganization, setEditingOrganization] = useState<
    Organization | null | undefined
  >(undefined);
  const [form, setForm] = useState<OrganizationForm>(emptyForm);
  const [formError, setFormError] = useState("");

  const visibleOrganizations = useMemo(() => {
    const query = search.trim().toLowerCase();
    return organizations.filter((organization) => {
      const matchesSearch =
        !query ||
        organization.name.toLowerCase().includes(query) ||
        organization.code.toLowerCase().includes(query) ||
        formatType(organization.organizationType).toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && organization.isActive) ||
        (statusFilter === "INACTIVE" && !organization.isActive);
      return matchesSearch && matchesStatus;
    });
  }, [organizations, search, statusFilter]);

  function openCreateForm() {
    setForm(emptyForm);
    setFormError("");
    setEditingOrganization(null);
  }

  function openEditForm(organization: Organization) {
    setForm({
      name: organization.name,
      code: organization.code,
      organizationType: organization.organizationType,
      isActive: organization.isActive,
    });
    setFormError("");
    setEditingOrganization(organization);
  }

  function closeForm() {
    setEditingOrganization(undefined);
    setFormError("");
  }

  function saveOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = form.name.trim();
    const code = form.code.trim();

    if (name.length < 2 || name.length > 150) {
      setFormError("Name must be between 2 and 150 characters.");
      return;
    }
    if (code.length < 2 || code.length > 50 || !/^[A-Z0-9_-]+$/.test(code)) {
      setFormError("Use 2–50 uppercase letters, numbers, hyphens or underscores for the code.");
      return;
    }
    if (
      organizations.some(
        (organization) =>
          organization.code === code && organization.id !== editingOrganization?.id,
      )
    ) {
      setFormError("An organization with this code already exists.");
      return;
    }

    const now = new Date().toISOString();
    if (editingOrganization) {
      setOrganizations((current) =>
        current.map((organization) =>
          organization.id === editingOrganization.id
            ? {
                ...organization,
                ...form,
                name,
                code,
                updatedAt: now,
              }
            : organization,
        ),
      );
    } else {
      setOrganizations((current) => [
        {
          id: crypto.randomUUID(),
          ...form,
          name,
          code,
          createdAt: now,
          updatedAt: now,
        },
        ...current,
      ]);
    }
    closeForm();
  }

  function toggleStatus(organization: Organization) {
    const nextStatus = !organization.isActive;
    const action = nextStatus ? "activate" : "deactivate";
    if (!window.confirm(`Are you sure you want to ${action} ${organization.name}?`)) {
      return;
    }

    const now = new Date().toISOString();
    setOrganizations((current) =>
      current.map((item) =>
        item.id === organization.id
          ? { ...item, isActive: nextStatus, updatedAt: now }
          : item,
      ),
    );
  }

  const activeCount = organizations.filter((organization) => organization.isActive).length;

  return (
    <section className="organizations-workspace" aria-labelledby="organizations-title">
      <div className="org-preview-notice">
        <span className="notice-icon" aria-hidden="true">i</span>
        <p>
          <strong>Preview data only.</strong> Changes stay in this browser session; organization
          management endpoints are not currently exposed by the API.
        </p>
      </div>

      <div className="org-page-heading">
        <div>
          <div className="eyebrow">PLATFORM ADMINISTRATION <span>•</span> ORGANIZATIONS</div>
          <h1 id="organizations-title">Organizations</h1>
          <p className="page-subtitle">Manage the institutions participating in Epiqora.</p>
        </div>
        <button className="primary-button" onClick={openCreateForm}>
          <span aria-hidden="true">+</span> Add organization
        </button>
      </div>

      <div className="org-summary-grid">
        <article className="org-summary-card">
          <span className="org-summary-icon">▦</span>
          <div><span>Total organizations</span><strong>{organizations.length}</strong></div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon active">✓</span>
          <div><span>Active organizations</span><strong>{activeCount}</strong></div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon inactive">◷</span>
          <div><span>Inactive organizations</span><strong>{organizations.length - activeCount}</strong></div>
        </article>
      </div>

      <section className="org-directory panel-card" aria-label="Organization directory">
        <div className="org-directory-heading">
          <div>
            <h2>Organization directory</h2>
            <p>Browse, update, and manage organization status.</p>
          </div>
          <span className="org-count">{visibleOrganizations.length} shown</span>
        </div>

        <div className="org-toolbar">
          <label className="org-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search name, code or type"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search organizations"
            />
          </label>
          <label className="org-filter push-right">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            >
              <option value="ALL">All organizations</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
        </div>

        {visibleOrganizations.length ? (
          <div className="org-table-wrap">
            <table className="org-table">
              <thead>
                <tr>
                  <th scope="col">Organization</th>
                  <th scope="col">Type</th>
                  <th scope="col">Created</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleOrganizations.map((organization) => (
                  <tr key={organization.id}>
                    <td data-label="Organization">
                      <div className="org-name-cell">
                        <span className="org-initial">{organization.name.charAt(0).toUpperCase()}</span>
                        <span><strong>{organization.name}</strong><small>{organization.code}</small></span>
                      </div>
                    </td>
                    <td data-label="Type">{formatType(organization.organizationType)}</td>
                    <td data-label="Created">{formatDate(organization.createdAt)}</td>
                    <td data-label="Status">
                      <span className={`org-status ${organization.isActive ? "is-active" : "is-inactive"}`}>
                        <i /> {organization.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="org-actions">
                        <button className="text-button" onClick={() => openEditForm(organization)}>
                          Edit
                        </button>
                        <button
                          className={`text-button ${organization.isActive ? "danger" : ""}`}
                          onClick={() => toggleStatus(organization)}
                        >
                          {organization.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="org-empty-state">
            <span aria-hidden="true">⌕</span>
            <strong>No organizations found</strong>
            <p>Try another search or status filter.</p>
            {(search || statusFilter !== "ALL") && (
              <button
                className="text-button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </section>

      {editingOrganization !== undefined && (
        <div className="org-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeForm();
        }}>
          <section
            className="org-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="org-form-title"
          >
            <div className="org-modal-heading">
              <div>
                <h2 id="org-form-title">
                  {editingOrganization ? "Edit organization" : "Add organization"}
                </h2>
                <p>Enter the organization details below.</p>
              </div>
              <button className="modal-close" onClick={closeForm} aria-label="Close dialog">×</button>
            </div>
            <form onSubmit={saveOrganization}>
              <label className="form-field">
                <span>Organization name <b>*</b></span>
                <input
                  autoFocus
                  required
                  minLength={2}
                  maxLength={150}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Ministry of Health"
                />
              </label>
              <label className="form-field">
                <span>Organization code <b>*</b></span>
                <input
                  required
                  minLength={2}
                  maxLength={50}
                  value={form.code}
                  onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                  placeholder="e.g. MOH-KE"
                />
                <small>Uppercase letters, numbers, hyphens and underscores only.</small>
              </label>
              <label className="form-field">
                <span>Organization type <b>*</b></span>
                <select
                  required
                  value={form.organizationType}
                  onChange={(event) =>
                    setForm({ ...form, organizationType: event.target.value as OrganizationType })
                  }
                >
                  {organizationTypes.map((type) => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </label>
              <label className="org-active-toggle">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
                />
                <span><strong>Active organization</strong><small>Active organizations can participate in the platform.</small></span>
              </label>
              {formError && <p className="org-form-error" role="alert">{formError}</p>}
              <div className="org-modal-actions">
                <button type="button" className="secondary-button" onClick={closeForm}>Cancel</button>
                <button type="submit" className="primary-button">
                  {editingOrganization ? "Save changes" : "Create organization"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
