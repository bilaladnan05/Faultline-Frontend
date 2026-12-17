import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, LogIn, Mail } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { AccountAccessLayout } from "../components/layout/AccountAccessLayout";

export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  /**
   * Signs in against the API.
   *
   * The API answers one message for every failure - wrong password, unknown account,
   * disabled user - so this shows what it returned rather than inventing a more
   * specific one, which would hand an attacker the distinction the API withholds.
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }
    setLoading(true);
    try {
      const result = await signIn(email, password);
      if (result?.mfaRequired) {
        navigate("/mfa", {
          replace: true,
          state: {
            challengeToken: result.challengeToken,
            expiresAt: result.expiresAt,
            trustedDeviceTtlDays: result.trustedDeviceTtlDays,
            email: result.user?.email || email,
          },
        });
        return;
      }
      const user = result;
      // The onboarded-clusters list is the authenticated entry point. Onboarding
      // remains available as a separate route for adding more clusters.
      navigate(
        user?.mustChangePassword
          ? "/change-password"
          : user?.mfaEnrollmentRequired
            ? "/security/mfa"
            : "/clusters",
        { replace: true },
      );
    } catch (caught) {
      setError(
        caught?.status === 401
            ? caught.message
            : caught?.isNetwork
              ? "Cannot reach the Faultline API. Is the backend running?"
              : caught?.message || "Sign in failed.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccountAccessLayout>
      <span className="account-access__page-icon"><LogIn size={22} aria-hidden="true" /></span>
      <h1>Sign in to Faultline</h1>
      <p className="account-access__intro">Use your work email to access your incident workspace.</p>

      <form onSubmit={handleSubmit} className="account-access__form">
        {error && (
          <div role="alert" className="account-access__message">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        <div className="account-access__field">
          <label htmlFor="sign-in-email">Email address</label>
          <div className="account-access__input-wrap">
            <Mail size={17} className="account-access__input-icon" aria-hidden="true" />
            <input
              id="sign-in-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.io"
              className="account-access__input"
            />
          </div>
        </div>

        <div className="account-access__field">
          <div className="account-access__field-row">
            <label htmlFor="sign-in-password">Password</label>
            <Link to="/forgot-password" className="account-access__link">Forgot password?</Link>
          </div>
          <div className="account-access__input-wrap">
            <Lock size={17} className="account-access__input-icon" aria-hidden="true" />
            <input
              id="sign-in-password"
              type={showPass ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="account-access__input account-access__input--password"
            />
            <button
              type="button"
              aria-label={showPass ? "Hide password" : "Show password"}
              onClick={() => setShowPass((v) => !v)}
              className="account-access__toggle"
            >
              {showPass ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className="account-access__submit">
          {loading ? "Signing in…" : "Sign in"}
          {!loading && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>

      <p className="account-access__note">Need access to an existing workspace? Contact your administrator.</p>
    </AccountAccessLayout>
  );
}
