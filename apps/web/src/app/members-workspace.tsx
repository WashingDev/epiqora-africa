"use client";

import { useEffect, useState } from "react";
import { type MembershipItem, fetchMemberships } from "./api-client";

type Props = {
  token: string;
  organizationId: string;
};

export default function MembersWorkspace({ token, organizationId }: Props) {
  const [members, setMembers] = useState<MembershipItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadMembers() {
      setLoading(true);
      setError("");
      try {
        const res = await fetchMemberships(token, organizationId);
        if (active) {
          setMembers(res.data || []);
          setTotal(res.total || res.data?.length || 0);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load memberships");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadMembers();
    return () => {
      active = false;
    };
  }, [token, organizationId]);

  return (
    <section className="organizations-workspace" aria-labelledby="members-title">
      <div className="org-page-heading">
        <div>
          <div className="eyebrow">ORGANIZATION ACCESS <span>•</span> MEMBERSHIPS</div>
          <h1 id="members-title">Organization Members</h1>
          <p className="page-subtitle">
            Authenticated users with registered memberships in this organization.
          </p>
        </div>
      </div>

      <div className="org-summary-grid">
        <article className="org-summary-card">
          <span className="org-summary-icon">▦</span>
          <div>
            <span>Total members</span>
            <strong>{total}</strong>
          </div>
        </article>
        <article className="org-summary-card">
          <span className="org-summary-icon active">✓</span>
          <div>
            <span>Active memberships</span>
            <strong>{members.filter((m) => m.status === "ACTIVE").length}</strong>
          </div>
        </article>
      </div>

      <section className="org-directory panel-card" aria-label="Organization members directory">
        <div className="org-directory-heading">
          <div>
            <h2>Members Directory</h2>
            <p>Active and assigned members for this tenant.</p>
          </div>
          <span className="org-count">{members.length} members</span>
        </div>

        {loading ? (
          <div className="org-empty-state">
            <div className="auth-spinner" aria-hidden="true" />
            <p>Loading members from API...</p>
          </div>
        ) : error ? (
          <div className="org-empty-state">
            <strong style={{ color: "#d9534f" }}>Could not load members</strong>
            <p>{error}</p>
          </div>
        ) : members.length > 0 ? (
          <div className="org-table-wrap">
            <table className="org-table">
              <thead>
                <tr>
                  <th scope="col">Membership ID</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created Date</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    <td data-label="Membership ID">
                      <strong>{m.id}</strong>
                    </td>
                    <td data-label="Status">
                      <span
                        className={`org-status ${
                          m.status === "ACTIVE" ? "is-active" : "is-inactive"
                        }`}
                      >
                        <i /> {m.status}
                      </span>
                    </td>
                    <td data-label="Created Date">
                      {m.createdAt
                        ? new Date(m.createdAt).toLocaleDateString("en-KE", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="org-empty-state">
            <strong>No members found</strong>
            <p>No membership records returned for this organization.</p>
          </div>
        )}
      </section>
    </section>
  );
}
