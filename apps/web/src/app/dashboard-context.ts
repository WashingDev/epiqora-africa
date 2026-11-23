export type DashboardRole = {
  id: string;
  name: string;
  code: string;
};

export type DashboardAssignment = {
  membershipId: string;
  organizationId: string;
  organization: {
    id: string;
    name: string;
    code: string;
    organizationType?: string;
  };
  joinedAt?: string | null;
  roles: DashboardRole[];
  permissions: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function parseRole(value: unknown): DashboardRole {
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.name) ||
    !isString(value.code)
  ) {
    throw new Error("The API returned an invalid role assignment.");
  }

  return {
    id: value.id,
    name: value.name,
    code: value.code,
  };
}

function parseAssignment(value: unknown): DashboardAssignment {
  if (
    !isRecord(value) ||
    !isRecord(value.organization) ||
    !isString(value.membershipId) ||
    !isString(value.organizationId) ||
    !isString(value.organization.id) ||
    !isString(value.organization.name) ||
    !isString(value.organization.code) ||
    !Array.isArray(value.roles) ||
    !Array.isArray(value.permissions) ||
    !value.roles.every((role) => isRecord(role)) ||
    !value.permissions.every(isString)
  ) {
    throw new Error("The API returned an invalid dashboard membership.");
  }

  if (
    value.organization.id !== value.organizationId
  ) {
    throw new Error("The API returned inconsistent organization identifiers.");
  }

  if (
    value.joinedAt !== undefined &&
    value.joinedAt !== null &&
    !isString(value.joinedAt)
  ) {
    throw new Error("The API returned an invalid membership date.");
  }

  const organizationType = value.organization.organizationType;

  if (
    organizationType !== undefined &&
    !isString(organizationType)
  ) {
    throw new Error("The API returned an invalid organization type.");
  }

  return {
    membershipId: value.membershipId,
    organizationId: value.organizationId,
    organization: {
      id: value.organization.id,
      name: value.organization.name,
      code: value.organization.code,
      ...(isString(organizationType) ? { organizationType } : {}),
    },
    ...(isString(value.joinedAt) || value.joinedAt === null
      ? { joinedAt: value.joinedAt }
      : {}),
    roles: value.roles.map(parseRole),
    permissions: [...new Set(value.permissions)],
  };
}

export async function fetchDashboardAssignments(
  accessToken: string,
): Promise<DashboardAssignment[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

  if (!apiUrl) {
    throw new Error("Set NEXT_PUBLIC_API_URL to connect to the Epiqora API.");
  }

  const response = await fetch(
    `${apiUrl}/organizations/my-dashboard-context`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(
      `Could not load assigned workspaces (API returned ${response.status}).`,
    );
  }

  const result: unknown = await response.json();

  if (
    !isRecord(result) ||
    !Array.isArray(result.data)
  ) {
    throw new Error(
      "The API returned an invalid dashboard context response.",
    );
  }

  return result.data.map(parseAssignment);
}