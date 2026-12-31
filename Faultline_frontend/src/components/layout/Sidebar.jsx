import { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight, Bell, Monitor, BookOpen, MessageSquareText,
  BarChart2, Lock, LogOut, Phone, Users, Server, Plug, Network, ShieldCheck,
  ScrollText, CreditCard, GitBranch, Workflow, Menu, X,
} from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import { FaultlineMark } from "../branding/FaultlineMark";
import { FEATURES, lockFor } from "../../auth/plans";
import { roleLabel } from "../../auth/roles";
import { useProject } from "../../context/useProject";
import { Modal } from "../ui/Overlay";
import { iconButton } from "../ui/styles";

/**
 * Every page, with the plan module that carries it. There is no separate incidents list:
 * the Incident Ledger is the list, and each row opens the incident's details page.
 */
const NAV = {
  clusters: { to: "/clusters", icon: Server, label: "Clusters", end: true, feature: FEATURES.CLUSTERS },
  onboarding: { to: "/clusters/onboarding", icon: Network, label: "Cluster Onboarding", feature: FEATURES.CLUSTER_ONBOARDING },
  alerts: { to: "/alerts", icon: Bell, label: "Alerts", feature: FEATURES.ALERTS },
  integrations: { to: "/integrations", icon: Plug, label: "Integrations", feature: FEATURES.INTEGRATIONS },
  runtime: { to: "/runtime", icon: Monitor, label: "Runtime", feature: FEATURES.LOG_AGGREGATOR },
  ledger: { to: "/ledger", icon: BookOpen, label: "Incident Ledger", feature: FEATURES.INCIDENT_LEDGER },
  code: { to: "/code", icon: GitBranch, label: "Code Intelligence" },
  playbooks: { to: "/playbooks", icon: Workflow, label: "Ansible Playbooks", feature: FEATURES.AUTO_REMEDIATION },
  reporting: { to: "/reporting", icon: BarChart2, label: "Reports", feature: FEATURES.REPORTING },
  voiceAgent: { to: "/voice-agent", icon: Phone, label: "Voice Agent", feature: FEATURES.VOICE_AGENT },
  whatsapp: { to: "/whatsapp", icon: MessageSquareText, label: "WhatsApp", feature: FEATURES.VOICE_AGENT },
  team: { to: "/team", icon: Users, label: "Team & Roles", feature: FEATURES.TEAM_MANAGEMENT },
  audit: { to: "/admin/audit", icon: ScrollText, label: "Audit Log" },
  subscription: { to: "/admin/subscription", icon: CreditCard, label: "Subscription" },
  security: { to: "/security/mfa", icon: ShieldCheck, label: "Account Security" },
};

/**
 * Each role has two menus: `start`, before a cluster is opened, and `cluster`, after
 * Manage (or View Logs) opens one.
 */
const MENUS = {
  /** Org owner (admin): organization pages, then everything but the cluster registry. */
  owner: {
    start: [NAV.clusters, NAV.onboarding, NAV.team, NAV.audit, NAV.subscription, NAV.integrations, NAV.security],
    cluster: [
      NAV.alerts, NAV.integrations, NAV.runtime,
      NAV.ledger, NAV.code, NAV.playbooks, NAV.reporting, NAV.voiceAgent, NAV.whatsapp, NAV.team, NAV.audit, NAV.subscription, NAV.security,
    ],
  },
  /** Onsite engineer: pick a cluster, then only its operational pages. */
  engineer: {
    start: [NAV.clusters, NAV.security],
    cluster: [NAV.alerts, NAV.runtime, NAV.ledger, NAV.code, NAV.playbooks, NAV.reporting, NAV.security],
  },
};

/** Registry pages explicitly leave cluster context; shared admin/security pages do not. */
const ORGANIZATION_PATHS = new Set([
  NAV.clusters.to,
  NAV.onboarding.to,
]);

const initialsOf = (name = "", email = "") => {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return ((email || "").slice(0, 2) || "??").toUpperCase();
};

/**
 * The menu is a courtesy, not the control: route guards and the API refuse what a role
 * may not reach, whatever this shows.
 */
function MenuContent({ onNavigate }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, isAdmin, signOut, entitlements } = useAuth();
  const { activeProject, clearActiveProject } = useProject();
  const inCluster = Boolean(activeProject);

  // Only the registry and onboarding pages explicitly leave the selected cluster.
  // Audit, subscription and account security are shared pages in both menus, so opening
  // one preserves the cluster the user was managing and keeps the cluster sidebar.
  useEffect(() => {
    if (ORGANIZATION_PATHS.has(pathname)) clearActiveProject();
  }, [pathname, clearActiveProject]);

  const menu = isAdmin ? MENUS.owner : MENUS.engineer;
  const navItems = inCluster ? menu.cluster : menu.start;

  // The open cluster is cleared too, so the next person to sign in on this tab starts
  // on their own start menu rather than inside someone else's cluster.
  const handleSignOut = async () => {
    clearActiveProject();
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-200">
        <FaultlineMark size={32} className="flex-shrink-0" />
        <span className="font-bold text-gray-900 text-[15px] tracking-tight">Faultline</span>
      </div>

      {/* The open cluster, and the way back to all of them. */}
      {inCluster && (
        <button
          type="button"
          onClick={() => {
            clearActiveProject();
            navigate("/clusters");
            onNavigate?.();
          }}
          title="Back to all clusters"
          className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-200 hover:bg-gray-50 transition-colors text-left"
        >
          <div className="w-7 h-7 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
            <Server size={13} className="text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Managing cluster</p>
            <p className="text-sm font-semibold text-gray-900 truncate">{activeProject.name}</p>
          </div>
          <ArrowLeftRight size={13} className="text-gray-300 flex-shrink-0" />
        </button>
      )}

      {/* Nav */}
      <nav aria-label="Main" className="min-h-0 flex-1 px-3 py-4 overflow-y-auto">
        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-2 mb-3">
          {inCluster ? "Cluster" : isAdmin ? "Organization" : "Your clusters"}
        </p>
        <ul className="space-y-0.5">
          {navItems.map(({ to, icon: Icon, label, end, feature }) => {
            // A module outside the plan stays visible, marked with the tier that carries
            // it, and opens an explanation rather than the page.
            const lock = lockFor(entitlements, feature);
            return (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  title={lock ? `${label} is on the ${lock.requiredPlanName} plan` : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : lock
                          ? "text-gray-500 hover:bg-gray-50"
                          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon size={16} className={isActive ? "text-blue-600" : lock ? "text-gray-300" : "text-gray-500"} />
                      <span className="flex-1">{label}</span>
                      {lock && (
                        <span className="flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                          <Lock size={9} /> {lock.requiredPlanName}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>

      </nav>

      {/* Signed-in user */}
      <div className="px-3 py-3 border-t border-gray-200">
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg">
          <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-indigo-700 text-xs font-bold">{initialsOf(user?.name, user?.email)}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 leading-tight truncate" title={user?.email}>
              {user?.name ?? "Signed in"}
            </p>
            <p className="text-xs text-gray-500 truncate">{roleLabel(user?.role)}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="text-gray-500 hover:text-red-600 transition-colors flex-shrink-0"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </>
  );
}

/** Always visible from the `lg` width up; below it, a drawer opened from a bar at the top. */
export default function Sidebar() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  // An open drawer would leave the page inert if the window grew past its breakpoint.
  useEffect(() => {
    if (!open) return undefined;
    const wide = window.matchMedia("(min-width: 1024px)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [open, close]);

  return (
    <>
      <aside aria-label="Main menu" className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-gray-200 bg-white lg:flex">
        <MenuContent />
      </aside>

      <nav aria-label="Menu bar" className="fixed inset-x-0 top-0 z-20 flex h-14 items-center gap-2 border-b border-gray-200 bg-white px-3 lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-haspopup="dialog" className={iconButton}>
          <Menu size={20} aria-hidden="true" />
        </button>
        <FaultlineMark size={26} />
        <span className="text-[15px] font-bold tracking-tight text-gray-900">Faultline</span>
      </nav>

      {open && (
        <Modal onClose={close} labelledBy="mobile-menu-title" className="ml-0 mr-auto h-dvh max-h-none w-72 max-w-[85vw]">
          <div className="flex h-full flex-col">
            <h2 id="mobile-menu-title" className="sr-only">Main menu</h2>
            <button type="button" onClick={close} aria-label="Close menu" className={`${iconButton} absolute right-3 top-3.5`}>
              <X size={18} aria-hidden="true" />
            </button>
            <MenuContent onNavigate={close} />
          </div>
        </Modal>
      )}
    </>
  );
}
