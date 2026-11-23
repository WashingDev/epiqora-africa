"use client";

import { useEffect, useState } from "react";
import { type RoleItem, fetchRoles } from "./api-client";

type Props = {
  token: string;
  organizationId: string;
};

export default function RolesWorkspace({ token, organizationId }: Props) {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadRoles() {
      setLoading(true);
      setError("");
      try {
        const res = await fetchRoles(token, organizationId);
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
  }, [token, organizationId]);

  return (
    <section className="organizations-workspace" aria-labelledby="roles-title">
      <div className="org-page-heading">
        <div>
          <div className="eyebrow">ACCESS CONTROL <span>•</span> RBAC</div>
          <h1 id="roles-title">Roles & Permissions</h1>
          <p className="page-subtitle">
            System and custom roles available for delegation in this organization.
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
      </div>

      <section className="org-directory panel-card" aria-label="Roles directory">
        <div className="org-directory-heading">
          <div>
            <h2>Role Catalog</h2>
            <p>Configured roles and functional capabilities.</p>
          </div>
          <span className="org-count">{roles.length} roles</span>
        </div>

        {loading ? (
          <div className="org-empty-state">
            <div className="auth-spinner" aria-hidden="true" />
            <p>Loading roles from API...</p>
          </div>
        ) : error ? (
          <div className="org-empty-state">
            <strong style={{ color: "#d9534f" }}>Could not load roles</strong>
            <p>{error}</p>
          </div>
        ) : roles.length > 0 ? (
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
                {roles.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Role Name">
                      <strong>{r.name}</strong>
                    </td>
                    <td data-label="Code">
                      <code>{r.code}</code>
                    </td>
                    <td data-label="Description">
                      <span>{r.description || "System RBAC role"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="org-empty-state">
            <strong>No roles found</strong>
            <p>No roles configured for this organization.</p>
          </div>
        )}
      </section>
    </section>
  );
}
