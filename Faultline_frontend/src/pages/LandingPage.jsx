import { Fragment } from "react";
import { Link } from "react-router-dom";
import "../styles/landing.css";
import { listPlans } from "../api/endpoints";
import { useApiResource } from "../hooks/useApiResource";

// Marketing page shown at "/" before anyone signs in. Everything on it is scoped
// under .fl-landing (see styles/landing.css) so its styles cannot leak into the
// app shell.

// Order matters: comments, then strings, then bare numbers.
const TOKEN_PATTERN =
  /(\/\/[^\n]*|→[^\n]*|"[^"]*"\s*[:=]|"[^"]*"|'[^']*'|\$[A-Za-z_]\w*|\bok\b|(?<![\w.-])\d+(?:\.\d+)?(?![\w.-]))/g;

function tokenClass(token) {
  if (token.startsWith("//") || token.startsWith("→")) return "c";
  if (/[:=]\s*$/.test(token)) return "k";
  if (token.startsWith('"') || token.startsWith("'") || token.startsWith("$")) return "s";
  if (token === "ok") return "g";
  return "n";
}

// Renders a code sample with light syntax colouring. The source is passed as a
// template literal so JSX whitespace collapsing never touches the formatting.
function Code({ children }) {
  const parts = String(children).split(TOKEN_PATTERN);
  return (
    <pre className="code">
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <span key={index} className={tokenClass(part)}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </pre>
  );
}

function Mark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M2 12.5L6 5.5L8.4 9.5L11.2 2.5L16 12.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M2 15.5H16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
    </svg>
  );
}

const CRACK_PATH =
  "M0 46 L318 46 L372 24 L438 62 L502 38 L560 50 L724 50 L790 18 L852 70 L916 44 L1010 44 L1078 60 L1136 30 L1200 46 L1440 46";

const PIPELINE = [
  {
    kind: "Code intelligence",
    name: "GitHub Connector",
    desc: "Synchronizes repositories for code-quality, vulnerability, and dependency analysis.",
    port: "Source context",
  },
  {
    kind: "Production monitoring",
    name: "Kubernetes telemetry",
    desc: "Collects and classifies application logs, container events, and infrastructure metrics.",
    port: "Logs · events · metrics",
  },
  {
    kind: "AI investigation",
    name: "HolmesGPT",
    desc: "Correlates runtime evidence with code context to identify probable root causes.",
    port: "Evidence-backed RCA",
  },
  {
    kind: "Controlled remediation",
    name: "Ansible playbooks",
    desc: "Runs approved, validated procedures against connected Kubernetes environments.",
    port: "Safeguarded execution",
  },
  {
    kind: "Audit and reporting",
    name: "Incident Ledger",
    desc: "Records evidence, investigation findings, remediation activity, and state changes.",
    port: "Traceable outcomes",
  },
];

const EVIDENCE_TRAIL = [
  { at: "14:02:11", what: "HIGH_MEMORY_UTILIZATION · 94.2%", score: "+0.45" },
  { at: "14:03:47", what: "OOM_KILLED · exit 137", score: "+0.35" },
  { at: "14:04:02", what: "Root cause linked to service context", score: "RCA" },
  { at: "14:12:30", what: "Approved playbook outcome recorded", score: "AUDIT" },
];

const INCIDENT_JSON = `// GET /incidents/inc_7f31c0/evidence
{
  "classification": "MEMORY_EXHAUSTION",
  "confidence": 0.98,
  "correlationWindowMs": 600000,
  "affectedResources": [
    "pod/payment-api-7d9c-h2k4",
    "pod/payment-api-7d9c-q8mz",
    "pod/payment-api-7d9c-x14v"
  ],
  "anomalies": 3,
  "evidence": 41,
  "timeline": 9,
  "investigation": "probable memory exhaustion",
  "remediation": "approved playbook"
}

// incident workflow
event=investigation_completed
playbook=approval_required
ledger=outcome_recorded`;

const STEPS = [
  {
    title: "Connect a GitHub repository",
    body: (
      <>
        Synchronize source code so findings can include repository structure and relevant
        dependencies.
      </>
    ),
  },
  {
    title: "Monitor a Kubernetes environment",
    body: (
      <>
        Collect application logs, container events, and infrastructure metrics to detect abnormal
        behavior.
      </>
    ),
  },
  {
    title: "Investigate with supporting evidence",
    body: (
      <>
        Review the incident timeline and AI-generated root-cause findings alongside operational and
        code context.
      </>
    ),
  },
  {
    title: "Approve, resolve, and learn",
    body: (
      <>
        Run an authorized Ansible playbook when appropriate, then use the ledger and reports for
        follow-up.
      </>
    ),
  },
];

const FEATURES = [
  {
    title: "User management and MFA",
    description: "Secure sign-in, role-based permissions, and auditable user actions.",
  },
  {
    title: "GitHub code intelligence",
    description:
      "Analyze code quality, vulnerabilities, and dependencies while building a repository-specific Code Knowledge Graph.",
  },
  {
    title: "Production monitoring",
    description: "Collect and classify Kubernetes logs, container events, and infrastructure metrics.",
  },
  {
    title: "AI-assisted root-cause analysis",
    description: "Use HolmesGPT to correlate operational evidence and surface probable causes.",
  },
  {
    title: "Incident playbook manager",
    description: "Maintain incident-specific Ansible playbooks and configure targets and parameters.",
  },
  {
    title: "Controlled remediation runner",
    description: "Execute approved procedures with safeguards, progress, logs, and recorded outcomes.",
  },
  {
    title: "Immutable incident ledger",
    description: "Keep a timestamped history of detection, evidence, investigation, and resolution.",
  },
  {
    title: "Reporting and communication",
    description:
      "Export PDF, JSON, or CSV reports; create Slack tickets and deliver incident summaries and recovery estimates by voice.",
  },
  {
    title: "Subscription and tier management",
    description: "Manage feature access, agent limits, usage quotas, and scan frequency by plan.",
  },
];

export default function LandingPage() {
  const catalog = useApiResource(({ signal }) => listPlans({ signal }), []);
  const enterprise = catalog.data?.plans?.find((plan) => plan.id === "enterprise");
  return (
    <div className="fl-landing">
      <header className="nav">
        <div className="wrap nav-inner">
          <a className="brand" href="#top" aria-label="Faultline home">
            <Mark />
            Faultline
          </a>
          <nav className="nav-links" aria-label="Primary">
            <a href="#pipeline">Workflow</a>
            <a href="#detection">Capabilities</a>
            <a href="#telemetry">Scope</a>
            <Link to="/subscription">Plans</Link>
            <a href="#start">How it works</a>
          </nav>
          <div className="nav-actions">
            <Link className="btn ghost" to="/login">
              Sign in
            </Link>
            {/* The primary action for a visitor who has no account yet.
                "Open the console" used to sit here, but it points into the
                authenticated app and simply bounced them to the sign-in page. */}
            <Link className="btn btn-primary" to="/subscribe">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <svg className="crack" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
            <path d={CRACK_PATH} fill="none" stroke="var(--accent)" strokeWidth="6" opacity="0.08" />
            <path d={CRACK_PATH} fill="none" stroke="var(--accent)" strokeWidth="1" opacity="0.45" />
          </svg>

          <div className="wrap hero-inner">
            <span className="badge">
              <span className="dot" aria-hidden="true" />
              Code intelligence · production monitoring · controlled response
            </span>
            <h1>
              From code signals to <span className="thin">confident incident response.</span>
            </h1>
            <p className="lede">
              Faultline brings GitHub code analysis and Kubernetes production telemetry together.
              Investigate incidents with AI-assisted root-cause analysis, run approved Ansible
              playbooks with safeguards, and keep every finding and outcome in an auditable ledger.
            </p>
            <div className="hero-cta">
              <Link className="btn btn-primary btn-lg" to="/subscribe">
                Get started
              </Link>
              <a className="btn btn-lg" href="#pipeline">
                Explore the workflow
              </a>
            </div>
            {enterprise?.available && (
              <p className="hero-note">
                <Link to="/subscribe?plan=enterprise">
                  Enterprise {enterprise.priceLabel} / {enterprise.interval}
                </Link>
              </p>
            )}

            <div className="console">
              <div className="console-bar">
                <span className="path">GET /incidents/inc_7f31c0</span>
                <span className="cluster">booknest-prod</span>
              </div>
              <div className="console-body">
                <article className="incident">
                  <div className="incident-head">
                    <span className="pill">CRITICAL</span>
                    <span className="pill ok">STABILIZING</span>
                    <span className="incident-id">inc_7f31c0 · opened 14:02:11Z</span>
                  </div>
                  <h3 className="incident-title">MEMORY_EXHAUSTION</h3>
                  <p className="incident-scope">
                    deployment/payment-api · ns/checkout · 3 of 4 replicas
                  </p>

                  <div className="meter">
                    <div className="meter-row">
                      <span>Evidence score</span>
                      <span className="meter-val">0.98</span>
                    </div>
                    <div className="meter-track">
                      <div className="meter-fill" />
                    </div>
                  </div>

                  <div className="evidence">
                    {EVIDENCE_TRAIL.map((row) => (
                      <div className="evidence-item" key={row.at}>
                        <time>{row.at}</time>
                        <span className="what">{row.what}</span>
                        <span className="score">{row.score}</span>
                      </div>
                    ))}
                  </div>
                </article>

                <div className="stream">
                  <span className="stream-label">Incident evidence and response</span>
                  <Code>{INCIDENT_JSON}</Code>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="strip">
          <div className="wrap">
            <div className="strip-grid">
              <div className="strip-cell">
                <div className="strip-num">GitHub</div>
                <div className="strip-cap">Code intelligence</div>
              </div>
              <div className="strip-cell">
                <div className="strip-num">Kubernetes</div>
                <div className="strip-cap">Production monitoring</div>
              </div>
              <div className="strip-cell">
                <div className="strip-num">Approved</div>
                <div className="strip-cap">Safeguarded remediation</div>
              </div>
              <div className="strip-cell">
                <div className="strip-num">Auditable</div>
                <div className="strip-cap">Incident history and outcomes</div>
              </div>
            </div>
          </div>
        </section>

        <section id="pipeline" className="band">
          <div className="wrap">
            <span className="eyebrow">One connected workflow</span>
            <h2>From source-code context to an auditable resolution.</h2>
            <p className="section-sub">
              Faultline connects repository intelligence with production signals, then carries
              investigation and approved remediation through to the incident record.
            </p>

            <div className="pipe-scroll">
              <div className="pipe">
                {PIPELINE.map((node, index) => (
                  <Fragment key={node.name}>
                    {index > 0 && (
                      <div className="hop" aria-hidden="true">
                        <span />
                      </div>
                    )}
                    <div className="node">
                      <div className="node-kind">{node.kind}</div>
                      <div className="node-name">{node.name}</div>
                      <p className="node-desc">{node.desc}</p>
                      <div className="node-port">{node.port}</div>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="detection" className="band">
          <div className="wrap">
            <span className="eyebrow">Project capabilities</span>
            <h2>Every stage of incident management, in one place.</h2>
            <p className="section-sub">
              A web-based operations workspace for secure access, code and runtime insight,
              evidence-led investigation, controlled response, and reporting.
            </p>

            <div className="bento">
              {FEATURES.map((feature) => (
                <div className="card span-2" key={feature.title}>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="telemetry" className="band">
          <div className="wrap">
            <span className="eyebrow">Project scope</span>
            <h2>Built for controlled, cloud-native environments.</h2>
            <p className="section-sub">
              The project focuses on a practical academic demonstration of incident detection,
              investigation, and response—not an unrestricted enterprise operations platform.
            </p>

            <div className="split">
              <div className="panel">
                <div className="panel-head">
                  <span>In scope</span>
                  <span>Included</span>
                </div>
                <div className="panel-body">
                  <ul className="scope-list">
                    <li>Web dashboard for incident operations and reporting</li>
                    <li>GitHub repository analysis and Kubernetes monitoring</li>
                    <li>Controlled testing with local Kubernetes, including Minikube</li>
                    <li>Supported Azure/AWS and GitHub integrations</li>
                  </ul>
                </div>
              </div>

              <div className="panel">
                <div className="panel-head">
                  <span>Out of scope</span>
                  <span>Not included</span>
                </div>
                <div className="panel-body">
                  <ul className="scope-list">
                    <li>GCP, IBM Cloud, and non-GitHub source-control providers</li>
                    <li>Native iOS and Android applications</li>
                    <li>Physical data-center hardware and facility monitoring</li>
                    <li>99.99% uptime guarantees or extreme horizontal scaling</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="start" className="band">
          <div className="wrap">
            <span className="eyebrow">Incident lifecycle</span>
            <h2>Move from signal to learning with safeguards at every step.</h2>
            <p className="section-sub">
              Keep engineers in control of remediation while preserving the evidence and decisions
              needed for post-incident analysis.
            </p>

            <div className="split">
              <ol className="step-list">
                {STEPS.map((step, index) => (
                  <li className="step" key={step.title}>
                    <span className="step-n">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <h4 className="step-title">{step.title}</h4>
                      <p>{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="panel">
                <div className="panel-head">
                  <span>faultline · incident record</span>
                  <span>Controlled response</span>
                </div>
                <div className="panel-body">
                  <ol className="scope-list">
                    <li>Review the probable cause and supporting evidence</li>
                    <li>Confirm the playbook, parameters, and target environment</li>
                    <li>Require the configured authorization before execution</li>
                    <li>Record progress, logs, and the final outcome in the ledger</li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-band">
          <div className="wrap">
            <h2>Connect code, production signals, and incident response.</h2>
            <p className="section-sub">
              Start with Faultline’s web dashboard and choose the plan that fits your team.
            </p>
            <div className="hero-cta">
              <Link className="btn btn-primary btn-lg" to="/subscribe">
                Get started
              </Link>
              <a className="btn btn-lg" href="#pipeline">
                Explore the workflow
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap foot">
          <div>
            <a className="brand" href="#top">
              <Mark />
              Faultline
            </a>
            <p className="foot-note">AI-assisted DevOps incident management · web dashboard</p>
          </div>
          <div className="foot-cols">
            <div className="foot-col">
              <strong>Product</strong>
              <a href="#detection">Code intelligence</a>
              <a href="#detection">AI investigation</a>
              <a href="#detection">Remediation</a>
            </div>
            <div className="foot-col">
              <strong>Workflow</strong>
              <a href="#pipeline">Incident workflow</a>
              <a href="#detection">Incident ledger</a>
              <a href="#telemetry">Project scope</a>
            </div>
            <div className="foot-col">
              <strong>Start</strong>
              <Link to="/subscription">Plans</Link>
              <Link to="/subscribe">Subscribe</Link>
              <Link to="/login">Sign in</Link>
              <a href="#start">Incident lifecycle</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
