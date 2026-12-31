import { useState } from "react";
import { Bell, HelpCircle, Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { listIncidents } from "../../api/endpoints";
import { useProject } from "../../context/useProject";
import { useApiResource } from "../../hooks/useApiResource";
import { usePageTitle } from "../../hooks/usePageTitle";
import { Modal } from "../ui/Overlay";
import { primaryButton } from "../ui/styles";

const BREADCRUMB_ROUTES = {
  Clusters: "/clusters",
  "Incident Ledger": "/ledger",
};

export default function TopBar({ breadcrumbs = [], inCluster = false, action, showSearchAndHelp = true, alertsControl }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [showHelp, setShowHelp] = useState(false);

  const cluster = useProject()?.activeProject;
  const clusterId = cluster?.clusterId;
  const clusterName = inCluster ? cluster?.name ?? clusterId : null;
  const crumbs = clusterName ? ["Clusters", clusterName, ...breadcrumbs] : breadcrumbs;
  usePageTitle(breadcrumbs.at(-1), clusterName);
  const unresolved = useApiResource(
    async ({ signal }) => (await Promise.all(
      ["OPEN", "ACTIVE"].map((status) => listIncidents({ cluster: clusterId, status }, { signal })),
    )).flat().length,
    [clusterId],
    { enabled: Boolean(clusterId) && !alertsControl, pollMs: 60000 },
  );
  const alertsLabel = unresolved.data ? `Open alerts (${unresolved.data} unresolved)` : "Open alerts";

  const submitSearch = (event) => {
    event.preventDefault();
    const term = search.trim();
    navigate(term ? `/ledger?search=${encodeURIComponent(term)}` : "/ledger");
  };

  return (
    <>
      <header className="h-14 bg-white border-b border-gray-200 flex items-center gap-3 px-4 sm:gap-4 sm:px-6 flex-shrink-0">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm flex-1 min-w-0">
          {crumbs.map((crumb, index) => {
            const route = index < crumbs.length - 1 ? BREADCRUMB_ROUTES[crumb] : undefined;
            return (
              <span key={`${crumb}-${index}`} className={`items-center gap-1.5 min-w-0 ${index === crumbs.length - 1 ? "flex" : "hidden sm:flex"}`}>
                {index > 0 && <span className="hidden text-gray-300 sm:inline" aria-hidden="true">/</span>}
                {route ? (
                  <button type="button" onClick={() => navigate(route)} className="truncate text-gray-500 font-medium hover:text-blue-600">
                    {crumb}
                  </button>
                ) : (
                  <span className={`truncate ${index === crumbs.length - 1 ? "text-gray-900 font-semibold" : "text-gray-500 font-medium"}`}>
                    {crumb}
                  </span>
                )}
              </span>
            );
          })}
        </nav>

        {showSearchAndHelp && (
          <form onSubmit={submitSearch} role="search" className="relative hidden md:flex items-center">
            <Search size={14} className="absolute left-3 text-gray-500" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search incidents, assets or logs"
              placeholder="Search incidents, assets or logs..."
              className="pl-9 pr-4 py-1.5 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent w-48 xl:w-72 placeholder:text-gray-500"
            />
          </form>
        )}

        <div className="flex items-center gap-2">
          {alertsControl ?? <button type="button" onClick={() => navigate("/alerts")} aria-label={alertsLabel} title={alertsLabel} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 relative">
            <Bell size={15} aria-hidden="true" />
            {unresolved.data > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" aria-hidden="true" />}
          </button>}
          {showSearchAndHelp && (
            <button type="button" onClick={() => setShowHelp(true)} aria-label="Open help" title="Help" className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50">
              <HelpCircle size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {action && <div className="flex-shrink-0">{action}</div>}
      </header>

      {showSearchAndHelp && showHelp && (
        <Modal onClose={() => setShowHelp(false)} labelledBy="topbar-help-title" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl">
            <div className="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
              <div className="min-w-0 flex-1">
                <h2 id="topbar-help-title" className="text-sm font-bold text-gray-900">Faultline navigation help</h2>
                <p className="mt-1 text-xs leading-5 text-gray-600">Use the search box to filter the incident ledger. The bell opens alerts, breadcrumbs return to parent pages, and each page’s Refresh button reloads its latest data.</p>
              </div>
              <button type="button" onClick={() => setShowHelp(false)} aria-label="Close help" className="text-gray-500 hover:text-gray-600"><X size={16} /></button>
            </div>
            <div className="flex justify-end rounded-b-xl bg-gray-50 px-5 py-3">
              <button type="button" onClick={() => setShowHelp(false)} className={primaryButton}>Close</button>
            </div>
        </Modal>
      )}
    </>
  );
}
