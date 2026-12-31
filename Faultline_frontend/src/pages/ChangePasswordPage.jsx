import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ShieldAlert, AlertCircle, LogOut } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { FaultlineMark } from "../components/branding/FaultlineMark";
import PasswordFields from "../components/security/PasswordFields";
import { primaryButton } from "../components/ui/styles";
import { usePageTitle } from "../hooks/usePageTitle";
import { usePasswordChange } from "../hooks/usePasswordChange";

/**
 * Where a newly provisioned admin lands, and the only screen they can reach.
 *
 * The password they signed in with was generated for them and sent by email, which
 * means it has sat in at least one mailbox and possibly a mail server's logs. Until it
 * is replaced the account is confined — by the API on every request, not merely by this
 * redirect — so this page explains that rather than presenting an unexplained wall.
 *
 * Anyone who is not confined changes their password from Account Security instead.
 */
export default function ChangePasswordPage() {
  usePageTitle("Change password");
  const navigate = useNavigate();
  const { user, mustChangePassword, signOut } = useAuth();
  const [confined] = useState(mustChangePassword);
  const password = usePasswordChange();

  if (!confined) return <Navigate to="/security" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    // The context has already adopted the refreshed session, so the guards have
    // released by the time this navigation happens.
    const updated = await password.submit();
    if (updated) navigate(updated.mfaEnrollmentRequired ? "/security" : "/clusters", { replace: true });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <main className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-3 mb-8">
          <FaultlineMark size={40} />
          <span className="text-2xl font-bold text-gray-900">Faultline</span>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-gray-900">Change password</h1>
            <p className="text-sm text-gray-500 mt-1">
              For security, you must replace your temporary password before continuing.
            </p>
          </div>

          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-sm px-3 py-2.5 rounded-lg mb-4">
            <ShieldAlert size={15} className="flex-shrink-0 mt-0.5" />
            <span>
              Your temporary password was sent by email, so it is not private. The
              rest of the application stays locked until you replace it.
            </span>
          </div>

          {password.error && (
            <div
              role="alert"
              className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2.5 rounded-lg mb-4"
            >
              <AlertCircle size={14} className="flex-shrink-0" />
              {password.error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <PasswordFields password={password} currentLabel="Temporary password" />

            <button
              type="submit"
              disabled={!password.canSubmit}
              className={`${primaryButton} w-full`}
            >
              {password.busy ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                "Change password"
              )}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-500 truncate">
              {user?.username ? `Signed in as ${user.username}` : user?.email}
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900"
            >
              <LogOut size={12} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
