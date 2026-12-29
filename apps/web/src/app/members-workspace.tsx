"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  type MembershipItem,
  type MembershipRoleAssignmentItem,
  type RoleItem,
  assignRole,
  createInvitation,
  fetchMembershipRoleAssignments,
  fetchMemberships,
  fetchRoles,
  removeRole,
} from "./api-client";

type Props = {
  organizationId: string;
  permissions: string[];
};

export default function MembersWorkspace({
  organizationId,
  permissions,
}: Props) {
  const [members, setMembers] = useState<MembershipItem[]>([]);
  const [total, setTotal] = useState(0);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<
    MembershipRoleAssignmentItem[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [error, setError] = useState("");
  const [rolesError, setRolesError] = useState("");
  const [operationMessage, setOperationMessage] = useState("");
  const [operationError, setOperationError] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>(
    {},
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [invitationEmail, setInvitationEmail] = useState("");
  const [selectedInvitationRoleId, setSelectedInvitationRoleId] = useState("");
  const [invitationBusy, setInvitationBusy] = useState(false);
  const [invitationError, setInvitationError] = useState("");
  const [invitationLink, setInvitationLink] = useState("");
  const [invitationExpiry, setInvitationExpiry] = useState("");
  const [invitationCopied, setInvitationCopied] = useState(false);
  const canReadRoles = permissions.includes("roles.read");
  const canAssignRoles = permissions.includes("roles.assign");
  const canInviteMembers =
    permissions.includes("memberships.manage") && canAssignRoles;

  const invitableRoleCodes = new Set([
    "PUBLIC_HEALTH_ANALYST",
    "RESPONSE_COORDINATOR",
    "SURVEILLANCE_OFFICER",
  ]);
  const invitableRoles = roles.filter((role) =>
    invitableRoleCodes.has(role.code),
  );
  const selectedInvitationRole = invitableRoles.find(
    (role) => role.id === selectedInvitationRoleId,
  );

  const assignmentsByMembership = useMemo(() => {
    const grouped: Record<string, MembershipRoleAssignmentItem[]> = {};

    for (const assignment of roleAssignments) {
      if (!grouped[assignment.membershipId]) {
        grouped[assignment.membershipId] = [];
      }

      grouped[assignment.membershipId].push(assignment);
    }

    return grouped;
  }, [roleAssignments]);

  const visibleMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((member) => {
      const matchesStatus =
        statusFilter === "ALL" || member.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      const memberRoles = assignmentsByMembership[member.id] ?? [];
      return (
        member.id.toLowerCase().includes(q) ||
        member.status.toLowerCase().includes(q) ||
        memberRoles.some(
          (a) =>
            a.role.name.toLowerCase().includes(q) ||
            a.role.code.toLowerCase().includes(q),
        )
      );
    });
  }, [assignmentsByMembership, members, searchQuery, statusFilter]);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetchMemberships(organizationId);
      setMembers(response.data || []);
      setTotal(response.total || response.data?.length || 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load memberships.",
      );
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  const loadRoleData = useCallback(async () => {
    if (!canReadRoles) {
      setRoles([]);
      setRoleAssignments([]);
      setRolesError("");
      return;
    }

    setRolesLoading(true);
    setRolesError("");

    try {
      const [availableRoles, assignments] = await Promise.all([
        fetchRoles(organizationId),
        fetchMembershipRoleAssignments(organizationId),
      ]);

      setRoles(availableRoles || []);
      setRoleAssignments(assignments || []);
    } catch (err) {
      setRolesError(
        err instanceof Error ? err.message : "Failed to load role information.",
      );
    } finally {
      setRolesLoading(false);
    }
  }, [organizationId, canReadRoles]);

  const refreshRoleData = useCallback(async () => {
    await loadRoleData();
  }, [loadRoleData]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadMembers();
      }
    });
    return () => {
      active = false;
    };
  }, [loadMembers]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadRoleData();
      }
    });
    return () => {
      active = false;
    };
  }, [loadRoleData]);

  async function handleAssignRole(membershipId: string) {
    const roleId = selectedRoles[membershipId];

    if (!roleId) {
      setOperationError("Select a role before assigning it.");
      setOperationMessage("");
      return;
    }

    setBusyKey(membershipId);
    setOperationError("");
    setOperationMessage("");

    try {
      await assignRole(organizationId, membershipId, roleId);
      setOperationMessage("Role assigned successfully.");
      setSelectedRoles((current) => ({
        ...current,
        [membershipId]: "",
      }));
      await refreshRoleData();
    } catch (err) {
      setOperationError(
        err instanceof Error ? err.message : "Could not assign this role.",
      );
    } finally {
      setBusyKey("");
    }
  }

  async function handleRemoveRole(membershipId: string, roleId: string) {
    const key = membershipId + ":" + roleId;

    setBusyKey(key);
    setOperationError("");
    setOperationMessage("");

    try {
      await removeRole(organizationId, membershipId, roleId);
      setOperationMessage("Role removed successfully.");
      await refreshRoleData();
    } catch (err) {
      setOperationError(
        err instanceof Error ? err.message : "Could not remove this role.",
      );
    } finally {
      setBusyKey("");
    }
  }

  async function handleCreateInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInvitationError("");
    setInvitationLink("");
    setInvitationExpiry("");
    setInvitationCopied(false);

    if (!selectedInvitationRole) {
      setInvitationError("Select an available role before creating the invitation.");
      return;
    }

    const email = invitationEmail.trim().toLowerCase();

    if (!email) {
      setInvitationError("Enter the email address for the invitation.");
      return;
    }

    setInvitationBusy(true);

    try {
      const result = await createInvitation(
        organizationId,
        email,
        selectedInvitationRole.id,
      );

      const link =
        window.location.origin +
        "/accept-invitation?token=" +
        encodeURIComponent(result.token);

      setInvitationLink(link);
      setInvitationExpiry(result.invitation.expiresAt);
      setInvitationEmail("");
    } catch (err) {
      setInvitationError(
        err instanceof Error
          ? err.message
          : "Could not create the invitation.",
      );
    } finally {
      setInvitationBusy(false);
    }
  }

  async function handleCopyInvitationLink() {
    if (!invitationLink) return;

    try {
      await navigator.clipboard.writeText(invitationLink);
      setInvitationCopied(true);
    } catch {
      setInvitationError(
        "Automatic copying was unavailable. Select and copy the invitation link manually.",
      );
    }
  }

  const activeCount = members.filter(
    (member) => member.status === "ACTIVE",
  ).length;

  return (
    <section
      className="organizations-workspace"
      aria-labelledby="members-title"
    >
      <div className="org-page-heading">
        <div>
          <div className="eyebrow">
            ORGANIZATION ACCESS <span>•</span> MEMBERSHIPS &amp; GOVERNANCE
          </div>
          <h1 id="members-title">Organization Members</h1>
          <p className="page-subtitle">
            Manage institutional staff memberships, role assignments, and onboarding invitations.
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
            <strong>{activeCount}</strong>
          </div>
        </article>

        <article className="org-summary-card">
          <span className="org-summary-icon inactive">◎</span>
          <div>
            <span>Active role assignments</span>
            <strong>{roleAssignments.length}</strong>
          </div>
        </article>
      </div>

      {canInviteMembers && (
        <section
          className="org-directory panel-card"
          aria-labelledby="invitation-title"
        >
          <div className="org-directory-heading">
            <div>
              <h2 id="invitation-title">Invite an Organization Member</h2>
              <p>
                Provision a one-time onboarding invitation link valid for 24 hours.
              </p>
            </div>
            <span className="org-count">
              Role: {selectedInvitationRole?.name ?? "Select a role"}
            </span>
          </div>

          <div className="panel-body">
            {rolesLoading ? (
              <p className="page-subtitle">Loading available roles...</p>
            ) : rolesError ? (
              <div className="alert-banner is-error" role="alert">
                <span className="notice-icon">!</span>
                <div className="alert-banner-content">
                  <strong>Could not load roles for invitations</strong>
                  <p>{rolesError}</p>
                </div>
                <button
                  type="button"
                  className="secondary-button compact"
                  onClick={() => void refreshRoleData()}
                >
                  Retry
                </button>
              </div>
            ) : invitableRoles.length === 0 ? (
              <div className="alert-banner is-error" role="alert">
                <span className="notice-icon">!</span>
                <div className="alert-banner-content">
                  <strong>Role unavailable</strong>
                  <p>
                    None of the permitted operational roles are currently available. No invitation can be created.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateInvitation}>
                <div className="invite-panel-grid">
                  <label className="form-field">
                    <span>Invitation role <b>*</b></span>
                    <select
                      required
                      value={selectedInvitationRoleId}
                      onChange={(event) =>
                        setSelectedInvitationRoleId(event.target.value)
                      }
                      disabled={invitationBusy}
                    >
                      <option value="">Select a role</option>
                      {invitableRoles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Invitee email address <b>*</b></span>
                    <input
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      value={invitationEmail}
                      onChange={(event) =>
                        setInvitationEmail(event.target.value)
                      }
                      placeholder="analyst@institution.org"
                      disabled={invitationBusy}
                    />
                  </label>

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={
                      invitationBusy ||
                      rolesLoading ||
                      !selectedInvitationRole
                    }
                  >
                    {invitationBusy ? "Creating..." : "Create invitation"}
                  </button>
                </div>

                <div className="invite-meta-row">
                  <span>
                    Assigned role:{" "}
                    <strong>
                      {selectedInvitationRole?.name ?? "No role selected"}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>Single-use link (24h expiry)</span>
                </div>

                {invitationError && (
                  <p
                    className="org-form-error"
                    role="alert"
                    style={{ marginTop: "12px" }}
                  >
                    {invitationError}
                  </p>
                )}
              </form>
            )}

            {invitationLink && (
              <div className="invitation-result-card" role="status">
                <h3>Invitation link ready</h3>
                <p>
                  Share this link securely with the invitee. It can be used once
                  and expires at{" "}
                  <strong>
                    {new Date(invitationExpiry).toLocaleString("en-KE")}
                  </strong>
                  . No email was sent automatically.
                </p>

                <div className="invitation-link-row">
                  <input
                    type="text"
                    readOnly
                    aria-label="Invitation link"
                    value={invitationLink}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <button
                    type="button"
                    className="primary-button compact"
                    onClick={() => void handleCopyInvitationLink()}
                  >
                    {invitationCopied ? "Copied ✓" : "Copy link"}
                  </button>
                  <button
                    type="button"
                    className="secondary-button compact"
                    onClick={() => {
                      setInvitationLink("");
                      setInvitationExpiry("");
                      setInvitationCopied(false);
                      setInvitationError("");
                    }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {operationMessage && (
        <div className="alert-banner is-success" role="status">
          <span className="notice-icon">✓</span>
          <div className="alert-banner-content">
            <strong>Role assignment updated</strong>
            <p>{operationMessage}</p>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => setOperationMessage("")}
          >
            Dismiss
          </button>
        </div>
      )}

      {operationError && (
        <div className="alert-banner is-error" role="alert">
          <span className="notice-icon">!</span>
          <div className="alert-banner-content">
            <strong>Role operation failed</strong>
            <p>{operationError}</p>
          </div>
          <button
            type="button"
            className="text-button danger"
            onClick={() => setOperationError("")}
          >
            Dismiss
          </button>
        </div>
      )}

      <section
        className="org-directory panel-card"
        aria-label="Organization members directory"
      >
        <div className="org-directory-heading">
          <div>
            <h2>Members Directory</h2>
            <p>
              Active organization memberships and delegated institutional roles.
            </p>
          </div>
          <span className="org-count">{visibleMembers.length} shown</span>
        </div>

        <div className="org-toolbar">
          <label className="org-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search membership ID or role..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search members"
            />
          </label>

          <label className="org-filter push-right">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INVITED">Invited</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REVOKED">Revoked</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="org-empty-state">
            <div className="auth-spinner" aria-hidden="true" />
            <p>Loading members from API...</p>
          </div>
        ) : error ? (
          <div className="org-empty-state">
            <strong className="text-red-700">Could not load members</strong>
            <p>{error}</p>
            <button
              type="button"
              className="secondary-button compact"
              onClick={() => void loadMembers()}
            >
              Retry
            </button>
          </div>
        ) : visibleMembers.length > 0 ? (
          <div className="org-table-wrap">
            <table className="org-table">
              <thead>
                <tr>
                  <th scope="col">Membership ID</th>
                  <th scope="col">Status</th>
                  <th scope="col">Assigned roles</th>
                  <th scope="col">Created date</th>
                </tr>
              </thead>

              <tbody>
                {visibleMembers.map((member) => {
                  const assignedRoles =
                    assignmentsByMembership[member.id] || [];

                  const assignedRoleIds = new Set(
                    assignedRoles.map((assignment) => assignment.roleId),
                  );

                  const assignableRoles = roles.filter(
                    (role) => !assignedRoleIds.has(role.id),
                  );

                  return (
                    <tr key={member.id}>
                      <td data-label="Membership ID">
                        <code className="mono-id">{member.id}</code>
                      </td>

                      <td data-label="Status">
                        <span
                          className={`org-status ${
                            member.status === "ACTIVE"
                              ? "is-active"
                              : member.status === "INVITED"
                                ? "is-warning"
                                : "is-inactive"
                          }`}
                        >
                          <i /> {member.status}
                        </span>
                      </td>

                      <td data-label="Assigned roles">
                        {!canReadRoles ? (
                          <span className="table-cell-sub">
                            Role viewing permission required.
                          </span>
                        ) : rolesLoading ? (
                          <span className="table-cell-sub">
                            Loading roles...
                          </span>
                        ) : rolesError ? (
                          <span className="table-cell-sub">{rolesError}</span>
                        ) : (
                          <div className="role-assignments-cell">
                            {assignedRoles.length > 0 ? (
                              <div className="role-pill-list">
                                {assignedRoles.map((assignment) => (
                                  <div className="role-pill" key={assignment.id}>
                                    <div className="role-pill-info">
                                      <strong>{assignment.role.name}</strong>
                                      <small>
                                        {assignment.role.code} ·{" "}
                                        {new Date(
                                          assignment.assignedAt,
                                        ).toLocaleDateString("en-KE")}
                                      </small>
                                    </div>

                                    {canAssignRoles && (
                                      <button
                                        type="button"
                                        className="text-button danger"
                                        disabled={
                                          busyKey ===
                                          member.id + ":" + assignment.roleId
                                        }
                                        onClick={() =>
                                          void handleRemoveRole(
                                            member.id,
                                            assignment.roleId,
                                          )
                                        }
                                      >
                                        {busyKey ===
                                        member.id + ":" + assignment.roleId
                                          ? "Removing..."
                                          : "Remove"}
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="table-cell-sub">
                                No roles assigned yet.
                              </span>
                            )}

                            {canAssignRoles && (
                              <div className="role-assign-bar">
                                <select
                                  className="inline-select"
                                  aria-label={
                                    "Role to assign to membership " + member.id
                                  }
                                  value={selectedRoles[member.id] || ""}
                                  onChange={(event) =>
                                    setSelectedRoles((current) => ({
                                      ...current,
                                      [member.id]: event.target.value,
                                    }))
                                  }
                                  disabled={
                                    busyKey === member.id ||
                                    assignableRoles.length === 0
                                  }
                                >
                                  <option value="">
                                    {assignableRoles.length > 0
                                      ? "Select a role to add..."
                                      : "All roles assigned"}
                                  </option>

                                  {assignableRoles.map((role) => (
                                    <option key={role.id} value={role.id}>
                                      {role.name} ({role.code})
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  className="secondary-button compact"
                                  disabled={
                                    busyKey === member.id ||
                                    !selectedRoles[member.id]
                                  }
                                  onClick={() =>
                                    void handleAssignRole(member.id)
                                  }
                                >
                                  {busyKey === member.id
                                    ? "Assigning..."
                                    : "+ Assign"}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td data-label="Created date">
                        {member.createdAt
                          ? new Date(member.createdAt).toLocaleDateString(
                              "en-KE",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="org-empty-state">
            <span>⌕</span>
            <strong>No members found</strong>
            <p>
              {members.length === 0
                ? "No membership records were returned for this organization."
                : "No members match your current search or status filter."}
            </p>
          </div>
        )}

        {canReadRoles && rolesError && (
          <div className="panel-subfooter">
            <div className="alert-banner is-error" role="alert" style={{ marginBottom: 0 }}>
              <span className="notice-icon">!</span>
              <div className="alert-banner-content">
                <strong>Could not load role information</strong>
                <p>{rolesError}</p>
              </div>
              <button
                type="button"
                className="secondary-button compact"
                onClick={() => void refreshRoleData()}
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {canReadRoles && !rolesLoading && !rolesError && roles.length > 0 && (
          <div className="panel-subfooter">
            <h3>Available organization roles</h3>
            <div className="role-catalog-chips">
              {roles.map((role) => (
                <span className="role-catalog-chip" key={role.id}>
                  {role.name}
                </span>
              ))}
            </div>
            {!canAssignRoles && (
              <p className="page-subtitle" style={{ marginTop: "10px", fontSize: "12.5px" }}>
                You have read-only role visibility; role assignment requires the{" "}
                <code>roles.assign</code> permission.
              </p>
            )}
          </div>
        )}
      </section>
    </section>
  );
}
