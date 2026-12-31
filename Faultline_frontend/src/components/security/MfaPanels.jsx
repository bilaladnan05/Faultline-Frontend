import { useEffect, useState } from "react";
import { Copy, Download } from "lucide-react";
import QRCode from "qrcode";
import {
  disableMfa,
  finishMfaEnrollment,
  regenerateMfaRecoveryCodes,
  startMfaEnrollment,
} from "../../api/endpoints";
import { showToast } from "../../utils/toast";
import { ConfirmDialog, Drawer, ErrorNote, Field } from "../ui/Overlay";
import { dangerButton, inputClass, primaryButton, secondaryButton } from "../ui/styles";

const UNSAVED_CODES = {
  question: "Close without saving these codes? They can’t be shown again.",
  stay: "Keep them open",
  leave: "Close anyway",
};

function useMfaRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (work) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (caught) {
      setError(caught?.isNetwork ? "Cannot reach the Faultline API." : caught?.message || "The MFA operation failed.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function MfaSetupDrawer({ onChanged, onClose, onFinished }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const { busy, error, run } = useMfaRequest();

  if (recoveryCodes) return <RecoveryCodesStep codes={recoveryCodes} title="MFA is on" error={error} onClose={onFinished} />;

  const begin = () => run(async () => {
    setSetup(await startMfaEnrollment(password));
    setPassword("");
  });
  const verify = () => run(async () => {
    const result = await finishMfaEnrollment(setup.enrollmentToken, code);
    setRecoveryCodes(result.recoveryCodes);
    await onChanged();
  });

  return (
    <Drawer
      title="Set up MFA"
      subtitle={setup ? "Step 2 of 3: add Faultline to your authenticator app." : "Step 1 of 3: confirm it’s you."}
      busy={busy}
      dirty={Boolean(setup)}
      onClose={onClose}
      onSubmit={setup ? verify : begin}
      footer={(close) => (
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={busy || (setup ? !/^\d{6}$/.test(code) : !password)}>
            {busy ? "Checking…" : setup ? "Verify and turn on" : "Continue"}
          </button>
        </div>
      )}
    >
      <ErrorNote message={error} />
      {setup ? (
        <>
          <div className="grid gap-6 sm:grid-cols-[240px_minmax(0,1fr)] sm:items-start">
            <AuthenticatorQrCode value={setup.authenticatorUri} />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-gray-900">Can’t scan the code?</h3>
              <p className="mt-1 text-xs leading-5 text-gray-500">Choose “enter setup key” in your authenticator and copy this secret.</p>
              <code className="mt-3 block break-all rounded-lg bg-gray-900 px-4 py-3 text-sm font-bold tracking-wider text-white">{setup.secret}</code>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <CopyButton text={setup.secret} label="Copy secret" />
                <a href={setup.authenticatorUri} className="text-sm font-semibold text-blue-700 hover:underline">Open in an app</a>
              </div>
              <p className="mt-3 text-xs text-gray-500">Time based · SHA-1 · 6 digits · 30-second period</p>
            </div>
          </div>
          <CodeField autoFocus value={code} onChange={setCode} label="Current 6-digit code" />
        </>
      ) : (
        <>
          <p className="text-sm leading-6 text-gray-600">You’ll need an authenticator app such as Google Authenticator, Microsoft Authenticator or Authy.</p>
          <PasswordField value={password} onChange={setPassword} />
        </>
      )}
    </Drawer>
  );
}

export function RecoveryCodesDrawer({ onChanged, onClose }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const { busy, error, run } = useMfaRequest();

  if (recoveryCodes) return <RecoveryCodesStep codes={recoveryCodes} title="New recovery codes" error={error} onClose={onClose} />;

  return (
    <Drawer
      title="New recovery codes"
      subtitle="Your current recovery codes will stop working."
      busy={busy}
      onClose={onClose}
      onSubmit={() => run(async () => {
        const result = await regenerateMfaRecoveryCodes(password, code);
        setRecoveryCodes(result.recoveryCodes);
        await onChanged();
      })}
      footer={(close) => (
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={busy || !password || !code}>{busy ? "Creating…" : "Create new codes"}</button>
        </div>
      )}
    >
      <ErrorNote message={error} />
      <PasswordField value={password} onChange={setPassword} />
      <CodeField value={code} onChange={setCode} label="Authenticator or recovery code" />
    </Drawer>
  );
}

export function DisableMfaDialog({ onChanged, onClose }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const { busy, error, run } = useMfaRequest();
  return (
    <ConfirmDialog
      title="Turn off MFA?"
      confirmLabel={busy ? "Turning off…" : "Turn off MFA"}
      confirmClass={dangerButton}
      confirmDisabled={!password || !code}
      busy={busy}
      error={error}
      onClose={() => { if (!busy) onClose(); }}
      onConfirm={() => run(async () => {
        await disableMfa(password, code);
        showToast("MFA turned off");
        onClose();
        await onChanged();
      })}
    >
      <p>Your password alone will be enough to sign in, and your recovery codes will stop working.</p>
      <PasswordField value={password} onChange={setPassword} />
      <CodeField value={code} onChange={setCode} label="Authenticator or recovery code" />
    </ConfirmDialog>
  );
}

function RecoveryCodesStep({ codes, title, error, onClose }) {
  const text = codes.join("\n");
  const download = () => {
    const blob = new Blob([`Faultline MFA recovery codes\n\n${text}\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "faultline-mfa-recovery-codes.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Drawer
      title={title}
      subtitle="Save these recovery codes now. Each one works once if you lose your authenticator."
      dirty
      discard={UNSAVED_CODES}
      onClose={onClose}
      onSubmit={onClose}
      footer={<div className="flex justify-end"><button type="submit" className={primaryButton}>I saved these codes</button></div>}
    >
      <ErrorNote message={error} />
      <div className="grid grid-cols-2 gap-2 rounded-lg border border-gray-200 bg-gray-50 p-4 font-mono text-sm font-bold text-gray-800">
        {codes.map((value) => <span key={value}>{value}</span>)}
      </div>
      <div className="flex gap-2">
        <CopyButton initialFocus text={text} label="Copy all" />
        <button type="button" onClick={download} className={secondaryButton}><Download size={14} /> Download</button>
      </div>
    </Drawer>
  );
}

function AuthenticatorQrCode({ value }) {
  const [dataUrl, setDataUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 220,
      color: { dark: "#111827", light: "#ffffff" },
    })
      .then((url) => { if (!cancelled) setDataUrl(url); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [value]);

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
      {dataUrl ? (
        <img src={dataUrl} alt="QR code for adding Faultline to an authenticator app" className="mx-auto aspect-square w-full max-w-[220px]" />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-gray-50 px-4 text-sm text-gray-500">
          {failed ? "QR code unavailable. Use the manual setup key." : "Generating QR code…"}
        </div>
      )}
      <p className="mt-2 text-xs text-gray-500">The QR code is generated locally in this browser.</p>
    </div>
  );
}

function CopyButton({ text, label, initialFocus }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      showToast("Could not copy. Select the text and copy it instead.", "error");
    }
  };
  return <button type="button" data-autofocus={initialFocus} onClick={copy} className={secondaryButton}><Copy size={14} /> {copied ? "Copied" : label}</button>;
}

function PasswordField({ value, onChange }) {
  return (
    <Field label="Current password">
      <input data-autofocus type="password" autoComplete="current-password" value={value} onChange={(event) => onChange(event.target.value)} className={inputClass} />
    </Field>
  );
}

function CodeField({ value, onChange, label, autoFocus }) {
  return (
    <Field label={label}>
      <input type="text" autoFocus={autoFocus} autoComplete="one-time-code" value={value} onChange={(event) => onChange(event.target.value.toUpperCase())} className={`${inputClass} font-mono tracking-wider`} />
    </Field>
  );
}
