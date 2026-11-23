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
  keycloakUserId?: string;
  status: string;
  createdAt: string;
};

export type RoleItem = {
  id: string;
  code: string;
  name: string;
  description?: string;
  permissions?: string[];
};

export type PaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type SurveillanceSummary = {
  totalCases: number;
  activeCases: number;
  totalReports: number;
  pendingReports: number;
  totalDiseases: number;
  totalCounties: number;
};

function getApiBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!url) {
    throw new Error("Set NEXT_PUBLIC_API_URL to connect to the Epiqora API.");
  }
  return url;
}

async function request<T>(
  endpoint: string,
  token: string,
  organizationId?: string,
  options: RequestInit = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    ...(organizationId ? { "X-Organization-Id": organizationId } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  const response = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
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
    throw new Error(errorDetail);
  }

  return (await response.json()) as T;
}

// ----------------------------------------------------------------------
// Summary & Reference Data
// ----------------------------------------------------------------------

export async function fetchDiseases(token: string): Promise<Disease[]> {
  return request<Disease[]>("/diseases", token);
}

export async function fetchCounties(token: string): Promise<County[]> {
  return request<County[]>("/geography/counties", token);
}

export async function fetchSubCounties(
  token: string,
  countyId: string,
): Promise<SubCounty[]> {
  return request<SubCounty[]>(`/geography/counties/${encodeURIComponent(countyId)}/sub-counties`, token);
}

export async function fetchSurveillanceSummary(
  token: string,
  organizationId: string,
): Promise<SurveillanceSummary> {
  const [
    allCases,
    activeCases,
    allReports,
    pendingReports,
    diseases,
    counties,
  ] = await Promise.all([
    request<PaginatedResult<CaseRecordItem>>("/surveillance/cases?limit=1", token, organizationId).catch(() => ({ total: 0 })),
    request<PaginatedResult<CaseRecordItem>>("/surveillance/cases?outcome=ACTIVE_UNDER_TREATMENT&limit=1", token, organizationId).catch(() => ({ total: 0 })),
    request<PaginatedResult<SurveillanceReportItem>>("/surveillance/reports?limit=1", token, organizationId).catch(() => ({ total: 0 })),
    request<PaginatedResult<SurveillanceReportItem>>("/surveillance/reports?status=SUBMITTED&limit=1", token, organizationId).catch(() => ({ total: 0 })),
    fetchDiseases(token).catch(() => [] as Disease[]),
    fetchCounties(token).catch(() => [] as County[]),
  ]);

  return {
    totalCases: allCases.total,
    activeCases: activeCases.total,
    totalReports: allReports.total,
    pendingReports: pendingReports.total,
    totalDiseases: diseases.length,
    totalCounties: counties.length,
  };
}

// ----------------------------------------------------------------------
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
  token: string,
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
  return request<PaginatedResult<CaseRecordItem>>(
    `/surveillance/cases${query ? `?${query}` : ""}`,
    token,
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
  token: string,
  organizationId: string,
  input: CreateCaseInput,
): Promise<CaseRecordItem> {
  return request<CaseRecordItem>("/surveillance/cases", token, organizationId, {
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
  token: string,
  organizationId: string,
  id: string,
  input: UpdateCaseInput,
): Promise<CaseRecordItem> {
  return request<CaseRecordItem>(
    `/surveillance/cases/${encodeURIComponent(id)}`,
    token,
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
  token: string,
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
  return request<PaginatedResult<SurveillanceReportItem>>(
    `/surveillance/reports${query ? `?${query}` : ""}`,
    token,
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
  token: string,
  organizationId: string,
  input: CreateReportInput,
): Promise<SurveillanceReportItem> {
  return request<SurveillanceReportItem>("/surveillance/reports", token, organizationId, {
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
  token: string,
  organizationId: string,
  id: string,
  input: ReviewReportInput,
): Promise<SurveillanceReportItem> {
  return request<SurveillanceReportItem>(
    `/surveillance/reports/${encodeURIComponent(id)}/review`,
    token,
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

export async function fetchMemberships(
  token: string,
  organizationId: string,
  page = 1,
  limit = 20,
): Promise<{ data: MembershipItem[]; total: number }> {
  return request<{ data: MembershipItem[]; total: number }>(
    `/organizations/memberships?page=${page}&limit=${limit}`,
    token,
    organizationId,
  );
}

export async function fetchRoles(
  token: string,
  organizationId: string,
): Promise<RoleItem[]> {
  return request<RoleItem[]>("/organizations/roles", token, organizationId);
}
