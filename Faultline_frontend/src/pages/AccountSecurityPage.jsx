import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, ShieldCheck } from "lucide-react";
import { getMfaStatus } from "../api/endpoints";
import { useAuth } from "../auth/AuthContext";
import TopBar from "../components/layout/TopBar";
import ChangePasswordDrawer from "../components/security/ChangePasswordDrawer";
import { DisableMfaDialog, MfaSetupDrawer, RecoveryCodesDrawer } from "../components/security/MfaPanels";
import { AsyncSection } from "../components/ui/AsyncState";
import { cardClass, primaryButton, secondaryButton } from "../components/ui/styles";
import { useApiResource } from "../hooks/useApiResource";

export default function AccountSecurityPage() {
  const navigate = useNavigate();
  const { user, refreshUser, mfaEnrollmentRequired } = useAuth();
  const [lockedUntilSetup] = useState(mfaEnrollmentRequired);
  const mfa = useApiResource(({ signal }) => getMfaStatus({ signal }), []);
  const [panel, setPanel] = useState(null);
  const status = mfa.data;

  const refresh = () => Promise.all([mfa.refetch(), refreshUser()]);
  const close = () => setPanel(null);
  const finishSetup = () => {
    close();
    if (lockedUntilSetup) navigate("/clusters", { replace: true });
  };

  return (
    <div className="flex flex-1 flex-col">
      <TopBar breadcrumbs={["Account Security"]} />
      <div className="flex-1 overflow-y-auto bg-[#F5F6F8] p-4 sm:p-6">
        <main className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Account Security</h1>
            <p className="mt-1 text-sm text-gray-500">How you sign in as {user?.email}.</p>
          </div>

          <AsyncSection loading={mfa.loading} error={mfa.error} data={status} onRetry={mfa.refetch} loadingLabel="Loading MFA settings…">
            {status && (
              <SecurityCard
                icon={ShieldCheck}
                iconClass={status.enabled ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}
                title="Multi-factor authentication"
                description={status.enabled
                  ? `On. ${status.recoveryCodesRemaining} recovery codes remain.`
                  : "Off. Add a code from an authenticator app to your sign-in."}
                actions={status.enabled ? (
                  <>
                    <button type="button" className={secondaryButton} onClick={() => setPanel("codes")}>New recovery codes</button>
                    {!status.required && <button type="button" className={secondaryButton} onClick={() => setPanel("disable")}>Turn off MFA</button>}
                  </>
                ) : (
                  <button type="button" className={primaryButton} onClick={() => setPanel("setup")}>Set up MFA</button>
                )}
              >
                {!status.enabled && status.required && (
                  <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    Your administrator requires MFA. The rest of Faultline stays locked until you set it up.
                  </p>
                )}
              </SecurityCard>
            )}
          </AsyncSection>

          <SecurityCard
            icon={KeyRound}
            iconClass="bg-gray-100 text-gray-500"
            title="Password"
            description="Change the password you sign in with."
            actions={<button type="button" className={secondaryButton} onClick={() => setPanel("password")}>Change password</button>}
          />

          {panel === "setup" && <MfaSetupDrawer onChanged={refresh} onClose={close} onFinished={finishSetup} />}
          {panel === "codes" && <RecoveryCodesDrawer onChanged={refresh} onClose={close} />}
          {panel === "disable" && <DisableMfaDialog onChanged={refresh} onClose={close} />}
          {panel === "password" && <ChangePasswordDrawer onClose={close} />}
        </main>
      </div>
    </div>
  );
}

function SecurityCard({ icon: Icon, iconClass, title, description, actions, children }) {
  return (
    <section className={`${cardClass} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}><Icon size={20} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-gray-900">{title}</h2>
            <p className="mt-1 text-sm text-gray-500">{description}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      {children}
    </section>
  );
}
