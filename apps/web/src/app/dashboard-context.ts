export type DashboardAssignment = {
  membershipId: string;
  organizationId: string;
  organization: {
    id: string;
    name: string;
    code: string;
  };
  role: {
    id: string;
    name: string;
    code: string;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function parseAssignment(value: unknown): DashboardAssignment {
  if (
    !isRecord(value) ||
    !isRecord(value.organization) ||
    !isRecord(value.role) ||
    !isString(value.membershipId) ||
    !isString(value.organizationId) ||
    !isString(value.organization.id) ||
    !isString(value.organization.name) ||
    !isString(value.organization.code) ||
    !isString(value.role.id) ||
    !isString(value.role.name) ||
    !isString(value.role.code)
  ) {
    throw new Error("The API returned an invalid dashboard assignment.");
  }

  return {
    membershipId: value.membershipId,
    organizationId: value.organizationId,
    organization: {
      id: value.organization.id,
      name: value.organization.name,
      code: value.organization.code,
    },
    role: {
      id: value.role.id,
      name: value.role.name,
      code: value.role.code,
    },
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
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(
      `Could not load assigned dashboards (API returned ${response.status}).`,
    );
  }

  const result: unknown = await response.json();
  if (!Array.isArray(result)) {
    throw new Error("The API returned an invalid dashboard assignment list.");
  }

  return result.map(parseAssignment);
}
