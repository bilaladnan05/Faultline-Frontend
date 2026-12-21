import {
  Activity, BarChart3, Bell, BookOpen, CircleAlert, Layers, Network,
  Phone, Plug, Puzzle, Server, Users, Workflow,
} from "lucide-react";
import { FEATURES } from "../../auth/plans";

const featureDetails = {
  [FEATURES.CLUSTERS]: [Server, "View monitored clusters and open their workspaces."],
  [FEATURES.CLUSTER_ONBOARDING]: [Network, "Connect Kubernetes clusters to Faultline."],
  [FEATURES.INCIDENTS]: [CircleAlert, "Investigate incidents with timelines and supporting evidence."],
  [FEATURES.ALERTS]: [Bell, "Find unresolved alerts and filter them by severity."],
  [FEATURES.INCIDENT_LEDGER]: [BookOpen, "Search incident history and review past resolutions."],
  [FEATURES.TEAM_MANAGEMENT]: [Users, "Manage team roles and assign cluster access."],
  [FEATURES.INTEGRATIONS]: [Plug, "Connect Slack and route notifications to the right channels."],
  [FEATURES.LOG_AGGREGATOR]: [Activity, "Explore workload logs, metrics, and Kubernetes events."],
  [FEATURES.REPORTING]: [BarChart3, "Review incident trends and export reports."],
  [FEATURES.VOICE_AGENT]: [Phone, "Check Calling Agent readiness and track call delivery."],
  [FEATURES.AUTO_REMEDIATION]: [Workflow, "Manage playbooks and review remediation requests."],
};

export default function EnabledFeatures({ features, planName }) {
  if (!features?.length) return null;

  return (
    <section aria-labelledby="enabled-features-title" className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 bg-blue-50/60 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm">
            <Layers size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="enabled-features-title" className="text-base font-bold text-gray-900">Enabled features</h2>
            {planName && <p className="text-sm text-gray-600">Included in your {planName} plan</p>}
          </div>
        </div>
        <span className="rounded-full border border-blue-100 bg-white px-3 py-1 text-xs font-semibold text-blue-800">
          {features.length} enabled
        </span>
      </div>

      <ul className="grid gap-3 p-5 md:grid-cols-2 sm:p-6 xl:grid-cols-3">
        {features.map(({ id, label }) => {
          const [Icon, description] = featureDetails[id] ?? [Puzzle];

          return (
            <li key={id} className="flex min-w-0 items-start gap-3 rounded-xl border border-gray-200 bg-slate-50/70 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-100 bg-white text-blue-700">
                <Icon size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="break-words text-sm font-semibold leading-5 text-gray-900">{label}</h3>
                {description && <p className="mt-1 text-xs leading-5 text-gray-600">{description}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
