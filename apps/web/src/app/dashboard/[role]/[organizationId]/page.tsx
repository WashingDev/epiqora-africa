import { Suspense } from "react";
import { notFound } from "next/navigation";
import DashboardWorkspace from "../../../dashboard-workspace";
import { isDashboardSlug } from "../../../dashboard-config";

export default function DashboardPage({
  params,
}: {
  params: Promise<{ role: string; organizationId: string }>;
}) {
  return (
    <Suspense fallback={<div className="dashboard-route-loading">Loading your dashboard…</div>}>
      <ResolvedDashboardPage params={params} />
    </Suspense>
  );
}

async function ResolvedDashboardPage({
  params,
}: {
  params: Promise<{ role: string; organizationId: string }>;
}) {
  const { role, organizationId } = await params;
  if (!isDashboardSlug(role)) {
    notFound();
  }

  return <DashboardWorkspace role={role} organizationId={organizationId} />;
}
