export type Disease = {
  id: string;
  code: string;
  name: string;
  scientificName?: string;
  whoPriority: boolean;
  icd10Code?: string;
  icd11Code?: string;
};

export type County = {
  id: string;
  code: string;
  name: string;
  capital?: string;
};

export type SubCounty = {
  id: string;
  countyId: string;
  code: string;
  name: string;
};

export type CaseRecordItem = {
  id: string;
  organizationId: string;
  caseTrackingId: string;
  diseaseId: string;
  countyId: string;
  subCountyId?: string;
  facilityName?: string;
  ageYears?: number;
  sex?: "MALE" | "FEMALE" | "OTHER" | "UNKNOWN";
  classification: "SUSPECTED" | "PROBABLE" | "CONFIRMED" | "DISCARDED";
  outcome: "ACTIVE_UNDER_TREATMENT" | "RECOVERED" | "DECEASED" | "REFERRED" | "UNKNOWN";
  symptomOnsetDate: string;
  reportingDate: string;
  specimenCollected?: boolean;
  labConfirmed?: boolean;
  notes?: string;
  disease?: Disease;
  county?: County;
  subCounty?: SubCounty;
  createdAt: string;
};

export type SurveillanceReportItem = {
  id: string;
  organizationId: string;
  diseaseId: string;
  countyId: string;
  subCountyId?: string;
  facilityName?: string;
  periodType: "WEEKLY" | "MONTHLY";
  periodYear: number;
  periodUnit: number;
  suspectedCases: number;
  confirmedCases: number;
  deaths: number;
  hospitalizedCases: number;
  status: "DRAFT" | "SUBMITTED" | "VERIFIED" | "REJECTED";
  rejectionReason?: string;
  disease?: Disease;
  county?: County;
  subCounty?: SubCounty;
  createdAt: string;
};

export type MembershipItem = {
  id: string;
  organizationId: string;
  status: string;
  joinedAt?: string | null;
  createdAt: string;
};

export type RoleItem = {
  id: string;
  code: string;
  name: string;
  description?: string;
  permissions?: string[];
};
export type MembershipRoleAssignmentItem = {
  id: string;
  organizationId: string;
  membershipId: string;
  roleId: string;
  assignedAt: string;
  role: {
    id: string;
    name: string;
    code: string;
  };
};

export type PaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type SurveillanceSummary = {
  status: "complete" | "partial" | "unavailable";
  totalCases: number | null;
  activeCases: number | null;
  totalReports: number | null;
  pendingReports: number | null;
  totalDiseases: number | null;
  totalCounties: number | null;
  failedSources: string[];
};

export type AnalyticsSummary = {
  generatedAt: string;
  summary: {
    totalVerifiedCases: number;
    labConfirmedCases: number;
  };
  classification: {
    suspected: number;
    probable: number;
    confirmed: number;
    discarded: number;
  };
  outcomes: {
    activeUnderTreatment: number;
    recovered: number;
    deaths: number;
    referred: number;
    unknown: number;
  };
  dataQuality: {
    pending: number;
    verified: number;
    rejected: number;
  };
  byDisease: Array<{
    diseaseId: string;
    diseaseCode: string;
    diseaseName: string;
    totalCases: number;
  }>;
  byCounty: Array<{
    countyId: string;
    countyCode: string;
    countyName: string;
    totalCases: number;
  }>;
  monthlyTrend: Array<{
    month: string;
    totalCases: number;
  }>;
};
const CSRF_COOKIE_NAME = "epiqora_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";
const SAFE_HTTP_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

let cachedCsrfToken: string | null = null;

export function getApiBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!url) {
    throw new Error("Set NEXT_PUBLIC_API_URL to connect to the Epiqora API.");
  }
  return url;
}

export function setCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

export function clearCsrfToken(): void {
  cachedCsrfToken = null;
}

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  const matches = document.cookie
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${CSRF_COOKIE_NAME}=`));

  if (matches.length !== 1) {
    return null;
  }

  try {
    return decodeURIComponent(matches[0].slice(CSRF_COOKIE_NAME.length + 1));
  } catch {
    return null;
  }
}

export async function ensureCsrfToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const existing = cachedCsrfToken ?? readCsrfCookie();
    if (existing) {
      cachedCsrfToken = existing;
      return existing;
    }
  }

  const response = await fetch(`${getApiBaseUrl()}/auth/csrf`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Could not obtain a CSRF token for this session.");
  }

  const data = (await response.json()) as { csrfToken?: unknown };
  if (typeof data.csrfToken !== "string" || !data.csrfToken) {
    throw new Error("The API returned an invalid CSRF token response.");
  }

  cachedCsrfToken = data.csrfToken;
  return data.csrfToken;
}

async function parseErrorDetail(response: Response): Promise<string> {
  let errorDetail = `API error ${response.status}`;
  try {
    const errorJson = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(errorJson.message)) {
      errorDetail = errorJson.message.join(", ");
    } else if (typeof errorJson.message === "string") {
      errorDetail = errorJson.message;
    }
  } catch {
    // ignore parse error
  }
  return errorDetail;
}

export async function apiRequest<T>(
  endpoint: string,
  organizationId?: string,
  options: RequestInit = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const method = (options.method ?? "GET").toUpperCase();
  const headers: Record<string, string> = {
    ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(organizationId ? { "X-Organization-Id": organizationId } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (!SAFE_HTTP_METHODS.has(method)) {
    headers[CSRF_HEADER_NAME] = await ensureCsrfToken();
  }

  const response = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    method,
    credentials: "include",
    cache: "no-store",
    headers,
  });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response));
  }

  return (await response.json()) as T;
}

// ----------------------------------------------------------------------
// Summary & Reference Data
// ----------------------------------------------------------------------

export async function fetchDiseases(): Promise<Disease[]> {
  return apiRequest<Disease[]>("/diseases");
}

export async function fetchCounties(): Promise<County[]> {
  return apiRequest<County[]>("/geography/counties");
}

export async function fetchSubCounties(countyId: string): Promise<SubCounty[]> {
  return apiRequest<SubCounty[]>(
    `/geography/counties/${encodeURIComponent(countyId)}/sub-counties`,
  );
}


export async function fetchSurveillanceSummary(
  organizationId: string,
): Promise<SurveillanceSummary> {
  const results = await Promise.allSettled([
    apiRequest<PaginatedResult<CaseRecordItem>>(
      "/surveillance/cases?limit=1",
      organizationId,
    ),
    apiRequest<PaginatedResult<CaseRecordItem>>(
      "/surveillance/cases?outcome=ACTIVE_UNDER_TREATMENT&limit=1",
      organizationId,
    ),
    apiRequest<PaginatedResult<SurveillanceReportItem>>(
      "/surveillance/reports?limit=1",
      organizationId,
    ),
    apiRequest<PaginatedResult<SurveillanceReportItem>>(
      "/surveillance/reports?status=SUBMITTED&limit=1",
      organizationId,
    ),
    fetchDiseases(),
    fetchCounties(),
  ] as const);

  const [
    allCases,
    activeCases,
    allReports,
    pendingReports,
    diseases,
    counties,
  ] = results;

  const sourceNames = [
    "All cases",
    "Active cases",
    "All reports",
    "Pending reports",
    "Diseases",
    "Counties",
  ];

  const successfulCount = results.filter(
    (result) => result.status === "fulfilled",
  ).length;

  const failedSources = results.flatMap((result, index) =>
    result.status === "rejected" ? [sourceNames[index]] : [],
  );

  const status: SurveillanceSummary["status"] =
    successfulCount === results.length
      ? "complete"
      : successfulCount === 0
        ? "unavailable"
        : "partial";

  return {
    status,
    totalCases:
      allCases.status === "fulfilled" ? allCases.value.total : null,
    activeCases:
      activeCases.status === "fulfilled" ? activeCases.value.total : null,
    totalReports:
      allReports.status === "fulfilled" ? allReports.value.total : null,
    pendingReports:
      pendingReports.status === "fulfilled"
        ? pendingReports.value.total
        : null,
    totalDiseases:
      diseases.status === "fulfilled" ? diseases.value.length : null,
    totalCounties:
      counties.status === "fulfilled" ? counties.value.length : null,
    failedSources,
  };
}

// ----------------------------------------------------------------------
export async function fetchAnalytics(
  organizationId: string,
): Promise<AnalyticsSummary> {
  return apiRequest<AnalyticsSummary>("/surveillance/analytics", organizationId);
}
// Case Records
// ----------------------------------------------------------------------

export type CaseQueryParams = {
  page?: number;
  limit?: number;
  diseaseId?: string;
  countyId?: string;
  classification?: string;
  outcome?: string;
};

export async function fetchCaseRecords(
  organizationId: string,
  params: CaseQueryParams = {},
): Promise<PaginatedResult<CaseRecordItem>> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.diseaseId) searchParams.set("diseaseId", params.diseaseId);
  if (params.countyId) searchParams.set("countyId", params.countyId);
  if (params.classification) searchParams.set("classification", params.classification);
  if (params.outcome) searchParams.set("outcome", params.outcome);

  const query = searchParams.toString();
  return apiRequest<PaginatedResult<CaseRecordItem>>(
    `/surveillance/cases${query ? `?${query}` : ""}`,
    organizationId,
  );
}

export type CreateCaseInput = {
  caseTrackingId: string;
  diseaseId: string;
  countyId: string;
  subCountyId?: string;
  facilityName?: string;
  ageYears?: number;
  ageMonths?: number;
  sex?: "MALE" | "FEMALE" | "OTHER" | "UNKNOWN";
  isPregnant?: boolean;
  symptomOnsetDate: string;
  reportingDate: string;
  classification?: "SUSPECTED" | "PROBABLE" | "CONFIRMED" | "DISCARDED";
  outcome?: "ACTIVE_UNDER_TREATMENT" | "RECOVERED" | "DECEASED" | "REFERRED" | "UNKNOWN";
  specimenCollected?: boolean;
  labConfirmed?: boolean;
  notes?: string;
};

export async function createCaseRecord(
  organizationId: string,
  input: CreateCaseInput,
): Promise<CaseRecordItem> {
  return apiRequest<CaseRecordItem>("/surveillance/cases", organizationId, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type UpdateCaseInput = {
  classification?: "SUSPECTED" | "PROBABLE" | "CONFIRMED" | "DISCARDED";
  outcome?: "ACTIVE_UNDER_TREATMENT" | "RECOVERED" | "DECEASED" | "REFERRED" | "UNKNOWN";
  specimenCollected?: boolean;
  labConfirmed?: boolean;
  notes?: string;
};

export async function updateCaseRecord(
  organizationId: string,
  id: string,
  input: UpdateCaseInput,
): Promise<CaseRecordItem> {
  return apiRequest<CaseRecordItem>(
    `/surveillance/cases/${encodeURIComponent(id)}`,
    organizationId,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

// ----------------------------------------------------------------------
// Surveillance Reports (IDSR)
// ----------------------------------------------------------------------

export type ReportQueryParams = {
  page?: number;
  limit?: number;
  status?: string;
  diseaseId?: string;
  countyId?: string;
  periodType?: string;
  periodYear?: number;
};

export async function fetchSurveillanceReports(
  organizationId: string,
  params: ReportQueryParams = {},
): Promise<PaginatedResult<SurveillanceReportItem>> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.status) searchParams.set("status", params.status);
  if (params.diseaseId) searchParams.set("diseaseId", params.diseaseId);
  if (params.countyId) searchParams.set("countyId", params.countyId);
  if (params.periodType) searchParams.set("periodType", params.periodType);
  if (params.periodYear) searchParams.set("periodYear", String(params.periodYear));

  const query = searchParams.toString();
  return apiRequest<PaginatedResult<SurveillanceReportItem>>(
    `/surveillance/reports${query ? `?${query}` : ""}`,
    organizationId,
  );
}

export type CreateReportInput = {
  diseaseId: string;
  countyId: string;
  subCountyId?: string;
  facilityName?: string;
  periodType: "WEEKLY" | "MONTHLY";
  periodYear: number;
  periodUnit: number;
  suspectedCases?: number;
  confirmedCases?: number;
  deaths?: number;
  hospitalizedCases?: number;
};

export async function createSurveillanceReport(
  organizationId: string,
  input: CreateReportInput,
): Promise<SurveillanceReportItem> {
  return apiRequest<SurveillanceReportItem>("/surveillance/reports", organizationId, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type ReviewReportInput = {
  status: "VERIFIED" | "REJECTED";
  rejectionReason?: string;
  notes?: string;
};

export async function reviewSurveillanceReport(
  organizationId: string,
  id: string,
  input: ReviewReportInput,
): Promise<SurveillanceReportItem> {
  return apiRequest<SurveillanceReportItem>(
    `/surveillance/reports/${encodeURIComponent(id)}/review`,
    organizationId,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

// ----------------------------------------------------------------------
// Organization Administration (Members & Roles)
// ----------------------------------------------------------------------

export type CreateInvitationResponse = {
  created: boolean;
  invitation: {
    id: string;
    email: string;
    roleId: string;
    expiresAt: string;
  };
  token: string;
};

export async function createInvitation(
  organizationId: string,
  email: string,
  roleId: string,
): Promise<CreateInvitationResponse> {
  return apiRequest<CreateInvitationResponse>(
    "/native/organizations/invitations",
    organizationId,
    {
      method: "POST",
      body: JSON.stringify({ email, roleId }),
    },
  );
}
export async function fetchMemberships(
  organizationId: string,
  page = 1,
  limit = 20,
): Promise<{ data: MembershipItem[]; total: number }> {
  return apiRequest<{ data: MembershipItem[]; total: number }>(
    `/organizations/memberships?page=${page}&limit=${limit}`,
    organizationId,
  );
}

export async function fetchRoles(
  organizationId: string,
): Promise<RoleItem[]> {
  return apiRequest<RoleItem[]>("/organizations/roles", organizationId);
}
export async function fetchMembershipRoleAssignments(
  organizationId: string,
): Promise<MembershipRoleAssignmentItem[]> {
  return apiRequest<MembershipRoleAssignmentItem[]>(
    "/organizations/membership-role-assignments",
    organizationId,
  );
}

export async function assignRole(
  organizationId: string,
  membershipId: string,
  roleId: string,
): Promise<{
  id: string;
  organizationId: string;
  membershipId: string;
  roleId: string;
  assignedAt: string;
}> {
  return apiRequest(
    "/organizations/memberships/" + membershipId + "/roles",
    organizationId,
    {
      method: "POST",
      body: JSON.stringify({ roleId }),
    },
  );
}

export async function removeRole(
  organizationId: string,
  membershipId: string,
  roleId: string,
): Promise<{ message: string }> {
  return apiRequest(
    "/organizations/memberships/" + membershipId + "/roles/" + roleId,
    organizationId,
    {
      method: "DELETE",
    },
  );
}
