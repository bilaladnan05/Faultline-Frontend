import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Mail, MailCheck } from "lucide-react";
import { requestPasswordReset } from "../api/endpoints";
import { AccountAccessLayout, AccountAccessSubmit } from "../components/layout/AccountAccessLayout";
import { usePageTitle } from "../hooks/usePageTitle";

export default function ForgotPasswordPage() {
  usePageTitle("Forgot your password?");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (caught) {
      setError(
        caught?.isNetwork
          ? "Cannot reach the Faultline API."
          : caught?.message || "Could not request a password reset.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountAccessLayout>
      <span className="account-access__page-icon" data-busy={busy} data-confirmed={sent}>
        {sent ? <MailCheck size={22} aria-hidden="true" /> : <KeyRound size={22} aria-hidden="true" />}
      </span>
      <h1>{sent ? "Check your email" : "Forgot your password?"}</h1>
      {!sent && <p className="account-access__intro">Enter your account email to request a single-use password reset link.</p>}

      {sent ? (
        <div className="account-access__message account-access__message--success">
          <CheckCircle2 size={17} aria-hidden="true" />
          <span>If an active account exists for that email, a reset link has been sent. Check your inbox and spam folder.</span>
        </div>
      ) : (
        <form onSubmit={submit} className="account-access__form">
          {error && (
            <div role="alert" className="account-access__message">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          <div className="account-access__field">
            <label htmlFor="recovery-email">Email address</label>
            <div className="account-access__input-wrap">
              <Mail size={17} className="account-access__input-icon" aria-hidden="true" />
              <input
                id="recovery-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="account-access__input"
                placeholder="you@company.io"
              />
            </div>
          </div>
          <AccountAccessSubmit busy={busy} disabled={!email.trim()} label="Send reset link" busyLabel="Sending…" />
        </form>
      )}
      <p role="status" className="sr-only">
        {busy ? "Sending reset request…" : sent ? "Password reset requested. Check your email." : ""}
      </p>
      <Link to="/login" className="account-access__back account-access__link">
        <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
      </Link>
    </AccountAccessLayout>
  );
}
