import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { useProject } from "../context/useProject";
import TopBar from "../components/layout/TopBar";
import ReportingAnalyticsDashboard from "../components/reporting/ReportingAnalyticsDashboard";
import ReportingDateRange from "../components/reporting/ReportingDateRange";
import SystemSummaryExport from "../components/reporting/SystemSummaryExport";
import { createReportingRange } from "../components/reporting/reportingRange";
import { useIncidentAnalytics, useIncidentTrends, useSystemSummary } from "../hooks/useReporting";

export default function ReportingPage() {
  const { activeProject } = useProject();
  if (!activeProject?.clusterId) return <Navigate to="/clusters" replace />;
  return <ClusterReports cluster={activeProject} />;
}

function ClusterReports({ cluster }) {
  const [rangeKey, setRangeKey] = useState("7d");
  // Freeze the anchor until the range changes so all three endpoints receive the exact
  // same window and polling/re-renders do not continuously invalidate the queries.
  const range = useMemo(() => createReportingRange(rangeKey), [rangeKey]);
  const filters = { clusterId: cluster.clusterId, from: range.from, to: range.to };
  const analytics = useIncidentAnalytics(filters);
  const trends = useIncidentTrends({ ...filters, bucket: range.bucket });
  const summary = useSystemSummary(filters);

  return <div className="flex flex-col flex-1">
    <TopBar breadcrumbs={["Clusters", cluster.name, "Reports"]} />
    <main className="flex-1 overflow-y-auto p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4"><div><h1 className="text-xl font-bold text-gray-900">Incident Reporting</h1><p className="text-sm text-gray-500 mt-1">Backend-calculated incident metrics, trends, and system health.</p></div><div className="flex flex-wrap items-center gap-2"><SystemSummaryExport filters={filters} /><ReportingDateRange value={rangeKey} onChange={setRangeKey} /></div></div>
      <ReportingAnalyticsDashboard analytics={analytics} trends={trends} summary={summary} />
    </main>
  </div>;
}
