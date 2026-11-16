export const dashboardConfigs = {
  "institution-admin": {
    code: "INSTITUTION_ADMIN",
    label: "Institution Administrator",
    title: "Institution overview",
    subtitle: "Manage your institution, members and access.",
    nav: [
      "Overview",
      "Organizations",
      "Members",
      "Roles & permissions",
      "Audit activity",
      "Settings",
    ],
    cards: [
      { label: "Active members", value: "—", detail: "Connect membership data" },
      { label: "Assigned roles", value: "—", detail: "Connect role assignments" },
      { label: "Pending reviews", value: "—", detail: "Connect review activity" },
      { label: "Audit events", value: "—", detail: "Connect audit log" },
    ],
    heading: "Institution administration",
    description: "Your institution's administration workspace.",
    activities: [
      {
        title: "Membership management",
        detail: "View and manage institution members.",
        status: "API connection pending",
      },
      {
        title: "Role assignments",
        detail: "Review role assignments and effective access.",
        status: "API connection pending",
      },
      {
        title: "Audit activity",
        detail: "Review recorded administrative actions.",
        status: "API connection pending",
      },
    ],
  },
  "surveillance-officer": {
    code: "SURVEILLANCE_OFFICER",
    label: "Surveillance Officer",
    title: "Surveillance workspace",
    subtitle: "Submit, monitor and review surveillance records.",
    nav: [
      "Overview",
      "Case records",
      "Surveillance reports",
      "Data quality",
      "Diseases",
      "Geography",
    ],
    cards: [
      { label: "Case records", value: "—", detail: "Connect surveillance API" },
      { label: "Reports submitted", value: "—", detail: "Connect reports API" },
      { label: "Awaiting review", value: "—", detail: "Connect review workflow" },
      { label: "Data quality tasks", value: "—", detail: "Connect data quality" },
    ],
    heading: "Surveillance operations",
    description:
      "Tools for reporting, case monitoring and data quality follow-up.",
    activities: [
      {
        title: "Case records",
        detail: "Create and review surveillance case records.",
        status: "API connection pending",
      },
      {
        title: "Surveillance reports",
        detail: "Submit periodic disease and location reports.",
        status: "API connection pending",
      },
      {
        title: "Data quality",
        detail: "Follow up on records requiring review.",
        status: "API connection pending",
      },
    ],
  },
  "public-health-analyst": {
    code: "PUBLIC_HEALTH_ANALYST",
    label: "Public Health Analyst",
    title: "Public health intelligence",
    subtitle: "Explore disease patterns and public health information.",
    nav: [
      "Overview",
      "Disease trends",
      "Geographic analysis",
      "Environmental intelligence",
      "Risk analysis",
      "Reports",
    ],
    cards: [
      { label: "Disease trends", value: "—", detail: "Awaiting verified data" },
      { label: "Counties covered", value: "—", detail: "Connect geography data" },
      { label: "Reports available", value: "—", detail: "Connect reports API" },
      {
        label: "Risk insights",
        value: "Planned",
        detail: "Predictive models not yet active",
      },
    ],
    heading: "Analysis and intelligence",
    description:
      "A workspace for epidemiological analysis and evidence-based reporting.",
    activities: [
      {
        title: "Disease trends",
        detail: "Explore verified surveillance data over time.",
        status: "Data connection pending",
      },
      {
        title: "Geographic analysis",
        detail: "Explore disease information by county and sub-county.",
        status: "Data connection pending",
      },
      {
        title: "Predictive risk intelligence",
        detail: "AI-assisted risk analysis is a planned capability.",
        status: "Planned capability",
      },
    ],
  },
  "response-coordinator": {
    code: "RESPONSE_COORDINATOR",
    label: "Response Coordinator",
    title: "Response coordination",
    subtitle: "Coordinate response activities, teams and resources.",
    nav: [
      "Overview",
      "Response activities",
      "Tasks",
      "Teams",
      "Resources",
      "Alerts",
    ],
    cards: [
      {
        label: "Active responses",
        value: "—",
        detail: "Response API not yet available",
      },
      { label: "Open tasks", value: "—", detail: "Task API not yet available" },
      {
        label: "Response teams",
        value: "—",
        detail: "Team API not yet available",
      },
      {
        label: "Escalations",
        value: "—",
        detail: "Alert API not yet available",
      },
    ],
    heading: "Response operations",
    description:
      "A workspace for coordinating response activities and readiness.",
    activities: [
      {
        title: "Response activities",
        detail: "Coordinate and monitor response operations.",
        status: "Planned integration",
      },
      {
        title: "Task coordination",
        detail: "Track assignments, progress and follow-ups.",
        status: "Planned integration",
      },
      {
        title: "Resources and teams",
        detail:
          "Organize response resources and participating teams.",
        status: "Planned integration",
      },
    ],
  },
} as const;

export type DashboardSlug = keyof typeof dashboardConfigs;

const dashboardSlugByCode: Partial<Record<string, DashboardSlug>> = {
  INSTITUTION_ADMIN: "institution-admin",
  SURVEILLANCE_OFFICER: "surveillance-officer",
  PUBLIC_HEALTH_ANALYST: "public-health-analyst",
  RESPONSE_COORDINATOR: "response-coordinator",
};

export function getDashboardSlug(code: string) {
  return dashboardSlugByCode[code];
}

export function isDashboardSlug(value: string): value is DashboardSlug {
  return Object.hasOwn(dashboardConfigs, value);
}
