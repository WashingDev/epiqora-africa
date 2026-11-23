import { Suspense } from "react";
import { redirect } from "next/navigation";

export default function LegacyDashboardPage({
  params,
}: {
  params: Promise<{ role: string; organizationId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="dashboard-route-loading">
          Redirecting to organization workspace...
        </div>
      }
    >
      <ResolvedLegacyDashboardPage params={params} />
    </Suspense>
  );
}

async function ResolvedLegacyDashboardPage({
  params,
}: {
  params: Promise<{ role: string; organizationId: string }>;
}): Promise<null> {
  const { organizationId } = await params;

  redirect(`/dashboard/org/${encodeURIComponent(organizationId)}`);
}
