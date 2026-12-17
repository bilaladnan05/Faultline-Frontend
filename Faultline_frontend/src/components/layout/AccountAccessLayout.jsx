import { Activity, ArrowLeft, CircleCheck, ScanLine } from "lucide-react";
import { Link } from "react-router-dom";
import { FaultlineMark } from "../branding/FaultlineMark";
import "../../styles/account-access.css";

const incidentSteps = [
  { time: "14:08", title: "Restart spike detected", icon: Activity },
  { time: "14:09", title: "Memory limit identified", icon: ScanLine },
  { time: "14:12", title: "Service recovered", icon: CircleCheck },
];

export function AccountAccessLayout({ children }) {
  return (
    <main className="account-access">
      <div className="account-access__surface">
        <header className="account-access__header">
          <Link to="/" className="account-access__brand" aria-label="Faultline home">
            <FaultlineMark size={27} />
            <span>Faultline</span>
          </Link>
          <Link to="/" className="account-access__home">
            <ArrowLeft size={15} aria-hidden="true" /> Home
          </Link>
        </header>
        <div className="account-access__content">{children}</div>
        <footer className="account-access__footer">Air University · Final Year Project</footer>
      </div>

      <aside className="account-access__showcase" aria-labelledby="account-showcase-title">
        <div className="account-access__showcase-content">
          <h2 id="account-showcase-title">From first signal<br />to <span>incident resolution.</span></h2>
          <p>Monitor your clusters, investigate failures, and track the response in one workspace.</p>

          <figure className="account-access__incident">
            <figcaption>Example incident</figcaption>
            <div className="account-access__incident-heading">
              <div>
                <h3>Repeated container restarts</h3>
                <p>production / payments-api</p>
              </div>
              <span className="account-access__incident-status"><CircleCheck size={14} aria-hidden="true" /> Resolved</span>
            </div>
            <ol className="account-access__timeline">
              {incidentSteps.map(({ time, title, icon: Icon }) => (
                <li key={time}>
                  <span className="account-access__step-icon"><Icon size={15} aria-hidden="true" /></span>
                  <span>{title}</span>
                  <time>{time}</time>
                </li>
              ))}
            </ol>
          </figure>
        </div>
      </aside>
    </main>
  );
}
