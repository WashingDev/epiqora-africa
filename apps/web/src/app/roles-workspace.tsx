"use client";

import { useEffect, useState } from "react";
import { type RoleItem, fetchRoles } from "./api-client";

type Props = {
  organizationId: string;
};

export default function RolesWorkspace({ organizationId }: Props) {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;
    async function loadRoles() {
      setLoading(true);
      setError("");
      try {
        const res = await fetchRoles(organizationId);
        if (active) {
          setRoles(res || []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load roles");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadRoles();
    return () => {
      active = false;
    };
  }, [organizationId]);

  const filteredRoles = roles.filter((role) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      role.name.toLowerCase().includes(q) ||
      role.code.toLowerCase().includes(q) ||
      (role.description && role.description.toLowerCase().includes(q))
    );
  });

  return (
    <section className="organizations-workspace" aria-labelledby="roles-title">
      <div className="org-page-heading">
        <div>
          <div className="eyebrow">
            ACCESS CONTROL <span>•</span> ROLE-BASED GOVERNANCE
          </div>
          <h1 id="roles-title">Roles &amp; Permissions</h1>
          <p className="page-subtitle">
            System and institutional roles available for delegation within your organization.
          </p>
        </div>
      </div>

      <div className="org-summary-grid">
        <article className="org-summary-card">
          <span className="org-summary-icon">▦</span>
          <div>
            <span>Available roles</span>
            <strong>{roles.length}</strong>
          </div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon active">✓</span>
          <div>
            <span>Access enforcement</span>
            <strong>RBAC Active</strong>
          </div>
        </article>
      </div>

      <section className="org-directory panel-card" aria-label="Roles directory">
        <div className="org-directory-heading">
          <div>
            <h2>Institutional Role Catalog</h2>
            <p>Configured operational roles and functional scopes.</p>
          </div>
          <span className="org-count">{filteredRoles.length} shown</span>
        </div>

        <div className="org-toolbar">
          <label className="org-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search role name, code, or description..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search roles"
            />
          </label>
        </div>

        {loading ? (
          <div className="org-empty-state">
            <div className="auth-spinner" aria-hidden="true" />
            <p>Loading roles from API...</p>
          </div>
        ) : error ? (
          <div className="org-empty-state">
            <strong style={{ color: "#b43d35" }}>Could not load roles</strong>
            <p>{error}</p>
          </div>
        ) : filteredRoles.length > 0 ? (
          <div className="org-table-wrap">
            <table className="org-table">
              <thead>
                <tr>
                  <th scope="col">Role Name</th>
                  <th scope="col">Code</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoles.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Role Name">
                      <span className="table-cell-primary">{r.name}</span>
                    </td>
                    <td data-label="Code">
                      <code className="mono-id">{r.code}</code>
                    </td>
                    <td data-label="Description">
                      <span>{r.description || "System RBAC institutional role"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="org-empty-state">
            <span>⌕</span>
            <strong>No roles found</strong>
            <p>
              {roles.length === 0
                ? "No roles are currently configured for this organization."
                : "No roles match your search query."}
            </p>
          </div>
        )}
      </section>
    </section>
  );
}
