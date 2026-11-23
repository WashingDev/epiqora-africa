import { Suspense } from "react";
import DashboardWorkspace from "@/app/dashboard-workspace";

export default function OrganizationDashboardPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="dashboard-route-loading">
          Loading workspace...
        </div>
      }
    >
      <ResolvedOrganizationDashboardPage params={params} />
    </Suspense>
  );
}

async function ResolvedOrganizationDashboardPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;

  return <DashboardWorkspace organizationId={organizationId} />;
}
