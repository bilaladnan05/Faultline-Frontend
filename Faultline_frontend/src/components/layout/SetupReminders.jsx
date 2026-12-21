import { useId, useRef } from "react";
import { Bell, CheckCircle2, ChevronRight, X } from "lucide-react";
import { Link } from "react-router-dom";
import { getSlackIntegration, getVoiceAgentStatus } from "../../api/endpoints";
import { useAuth } from "../../auth/AuthContext";
import { FEATURES } from "../../auth/plans";
import { useApiResource } from "../../hooks/useApiResource";
import { getSetupChecks } from "./setup-checks";

export default function SetupReminders({ clusters }) {
  const { user, isAdmin, entitlements, hasFeature } = useAuth();
  const dialog = useRef(null);
  const titleId = useId();
  const canCheckSlack = isAdmin && Boolean(entitlements) && hasFeature(FEATURES.INTEGRATIONS);
  const canCheckVoice = isAdmin && Boolean(entitlements) && hasFeature(FEATURES.VOICE_AGENT);
  const identity = [user?.id, user?.organizationId];
  const slack = useApiResource(({ signal }) => getSlackIntegration({ signal }), identity, { enabled: canCheckSlack });
  const voice = useApiResource(({ signal }) => getVoiceAgentStatus({ signal }), identity, { enabled: canCheckVoice });
  const checks = getSetupChecks({
    mfaEnabled: user?.mfaEnabled,
    clusters: isAdmin ? clusters : null,
    slack: canCheckSlack ? slack : null,
    voice: canCheckVoice ? voice : null,
  });
  const missing = checks.filter((check) => check.state === "missing");
  const unavailable = checks.filter((check) => check.state === "unavailable");
  const checking = checks.some((check) => check.state === "checking");
  const planUnknown = isAdmin && !entitlements;
  const close = () => dialog.current?.close();
  const open = (event) => {
    event.currentTarget.focus();
    dialog.current?.showModal();
  };

  return (
    <>
      <button
        type="button"
        aria-label={missing.length ? `Setup reminders (${missing.length})` : "Setup reminders"}
        aria-haspopup="dialog"
        title="Setup reminders"
        onClick={open}
        className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
      >
        <Bell size={15} aria-hidden="true" />
        {missing.length > 0 && (
          <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
            {missing.length}
          </span>
        )}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="fixed inset-auto right-4 top-16 m-0 max-h-[calc(100dvh-5rem)] w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-xl border border-gray-200 bg-white p-0 shadow-xl backdrop:bg-gray-950/20"
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-4">
          <div>
            <h2 id={titleId} className="text-sm font-bold text-gray-900">Setup reminders</h2>
            <p className="mt-1 text-xs text-gray-500">Features that need your attention.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close setup reminders" className="rounded-md p-1 text-gray-500 hover:bg-gray-100">
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        {missing.length > 0 && (
          <ul className="divide-y divide-gray-100">
            {missing.map(({ label, description, to }) => (
              <li key={label}>
                <Link to={to} onClick={close} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-blue-50 focus-visible:bg-blue-50">
                  <span>
                    <span className="block text-sm font-semibold text-gray-900">{label}</span>
                    <span className="mt-0.5 block text-xs text-gray-600">{description}</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-blue-600" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="px-4 pb-4 pt-3 text-xs text-gray-600" aria-live="polite">
          {checking && <p>Checking setup status…</p>}
          {!checking && !missing.length && !unavailable.length && !planUnknown && (
            <p className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" aria-hidden="true" /> You’re all caught up.</p>
          )}
          {unavailable.length > 0 && (
            <p>Status unavailable for {unavailable.map(({ label, to }, index) => (
              <span key={label}>{index > 0 ? ", " : ""}<Link to={to} onClick={close} className="font-medium text-blue-700 hover:underline">{label}</Link></span>
            ))}.</p>
          )}
          {planUnknown && <p>Couldn’t check integration setup because your plan details didn’t load.</p>}
          <p className="mt-2 text-gray-500">WhatsApp is unavailable in this version.</p>
        </div>
      </dialog>
    </>
  );
}
