import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, Mail, Clock } from "lucide-react";
import "../styles/landing.css";
import { useApiResource } from "../hooks/useApiResource";
import { getCheckoutStatus } from "../api/endpoints";
import { FaultlineMark } from "../components/branding/FaultlineMark";
import { usePageTitle } from "../hooks/usePageTitle";

/**
 * Where the payment provider sends the browser back to.
 *
 * Both outcomes land here; `outcome` distinguishes them. The success page is
 * deliberately modest about what it claims: it reports what the *provider* says about
 * the session and then points at the purchaser's inbox. It does not report whether the
 * account exists, and it never shows credentials.
 *
 * That is not coyness. Account creation happens on a signed webhook, out of band from
 * this redirect, so at the instant this page loads the account may be a second away.
 * More importantly, whoever holds this URL is not necessarily the purchaser — the
 * session id sits in a browser history and a referrer header — so credentials belong in
 * the mailbox we sent them to, and nowhere else.
 */
export default function PaymentReturnPage({ outcome = "success" }) {
  usePageTitle("Payment");
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");

  const status = useApiResource(
    ({ signal }) =>
      sessionId ? getCheckoutStatus(sessionId, { signal }) : Promise.resolve(null),
    [sessionId ?? ""],
    { enabled: outcome === "success" && !!sessionId },
  );

  const paid = status.data?.paid === true;
  const email = status.data?.email;
  const expired = status.data?.expired === true;
  const couldNotVerify = status.error || !sessionId;
  const failed = status.data?.failed === true;

  return (
    <div className="fl-landing">
      <nav className="nav">
        <div className="wrap nav-inner">
          <Link className="brand" to="/">
            <FaultlineMark size={20} />
            Faultline
          </Link>
          <div className="nav-actions">
            <Link className="btn" to="/login">
              Sign in
            </Link>
          </div>
        </div>
      </nav>

      <main>
        <section className="hero">
          <div className="wrap hero-inner narrow">
            {outcome === "cancel" ? (
              <>
                <span className="badge">
                  <XCircle size={13} aria-hidden="true" />
                  Checkout cancelled
                </span>
                <h1>
                  No payment was <span className="thin">taken.</span>
                </h1>
                <p className="lede">
                  You closed the payment page before it completed, so nothing was
                  charged and no account was created. You can pick up where you left
                  off whenever you like.
                </p>
                <div className="hero-cta">
                  <Link className="btn btn-primary btn-lg" to="/subscribe">
                    Back to checkout
                  </Link>
                  <Link className="btn btn-lg" to="/">
                    Return home
                  </Link>
                </div>
              </>
            ) : (
              <>
                <span className="badge">
                  <span className="dot" aria-hidden="true" />
                  {status.loading ? "Confirming payment…" : paid ? "Payment received" : expired ? "Checkout expired" : "Payment not confirmed"}
                </span>
                <h1>
                  {expired || failed || couldNotVerify ? "Payment not confirmed." : <>Check your <span className="thin">email.</span></>}
                </h1>

                {status.loading && (
                  <p className="lede">Confirming your payment with the provider…</p>
                )}

                {!status.loading && (expired || failed || couldNotVerify) && (
                  <p role="alert" className="lede">
                    {expired ? "This checkout expired before payment was completed."
                      : failed ? "Stripe could not complete the payment." : "We could not verify this checkout."}{" "}
                    <Link to="/subscribe">Return to pricing</Link>
                  </p>
                )}

                {!status.loading && !expired && !failed && !couldNotVerify && (
                  <p className="lede">
                    {paid
                      ? "Stripe confirmed your payment. We will send your username and a temporary password to"
                      : "Once the payment settles we will create your administrator account and send your username and a temporary password to"}{" "}
                    <strong>{email || "the address you entered"}</strong>.
                  </p>
                )}

                {!expired && !failed && !couldNotVerify && <div className="panel" style={{ marginTop: "1.5rem", textAlign: "left" }}>
                  <div className="panel-head">
                    <span className="eyebrow">What happens next</span>
                  </div>
                  <div className="panel-body">
                    <ol className="step-list">
                      <li className="step">
                        <span className="step-n" aria-hidden="true">1</span>
                        <div className="step-copy">
                          <h3 className="step-title">
                            <Mail size={15} aria-hidden="true" /> Check your inbox
                          </h3>
                          <p>
                          The email contains your <strong>username</strong> and a{" "}
                          <strong>temporary password</strong>. It can take a minute or
                          two — check your spam folder if it does not appear.
                          </p>
                        </div>
                      </li>
                      <li className="step">
                        <span className="step-n" aria-hidden="true">2</span>
                        <div className="step-copy">
                          <h3 className="step-title">Sign in</h3>
                          <p>Use the username and temporary password from the email.</p>
                        </div>
                      </li>
                      <li className="step">
                        <span className="step-n" aria-hidden="true">3</span>
                        <div className="step-copy">
                          <h3 className="step-title">Secure your account</h3>
                          <p>
                            Choose a new password when prompted. Access remains restricted
                            until the temporary password has been replaced.
                          </p>
                        </div>
                      </li>
                    </ol>
                  </div>
                </div>}

                {!status.loading && !paid && sessionId && (
                  <p className="notice warn" style={{ marginTop: "1rem", textAlign: "left" }}>
                    <Clock size={14} aria-hidden="true" />
                    The provider has not confirmed this payment as settled yet. Some
                    payment methods take a little longer; your credentials will arrive
                    once it clears.
                  </p>
                )}

                <div className="hero-cta">
                  <Link className="btn btn-primary btn-lg" to="/login">
                    <CheckCircle2 size={15} aria-hidden="true" /> Go to sign in
                  </Link>
                </div>
                <p className="hero-note">
                  Nothing after a few minutes? Contact support with your email address —
                  the payment is recorded either way.
                </p>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
