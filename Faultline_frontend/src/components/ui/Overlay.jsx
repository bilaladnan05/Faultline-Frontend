import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { dangerButton, iconButton, secondaryButton } from "./styles";

export function Modal({ className, onClose, labelledBy, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("[data-autofocus]")?.focus();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={`bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-gray-900/40 ${className}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClose={(event) => {
        // Browsers may close a dialog without a cancel event; reopen so the owner decides.
        if (event.currentTarget.open || !event.currentTarget.isConnected) return;
        event.currentTarget.showModal();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      {children}
    </dialog>,
    document.body,
  );
}

const UNSAVED_CHANGES = { question: "Discard your changes?", stay: "Keep editing", leave: "Discard" };

/**
 * The side pane for creating, editing and viewing one record. Yes/no questions use ConfirmDialog.
 * While `dirty`, every way of closing asks first; a `footer` function receives that guarded close.
 */
export function Drawer({ title, subtitle, dirty = false, busy = false, discard = UNSAVED_CHANGES, onClose, onSubmit, footer, children }) {
  const titleId = useId();
  const [asking, setAsking] = useState(false);
  const stayRef = useRef(null);
  useEffect(() => { if (asking) stayRef.current?.focus(); }, [asking]);
  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };
  return (
    <Modal onClose={close} labelledBy={titleId} className="ml-auto h-dvh max-h-none w-full max-w-2xl">
      <form className="flex h-full flex-col" onChange={() => setAsking(false)} onSubmit={(event) => { event.preventDefault(); onSubmit?.(); }}>
        <header className="flex items-start gap-3 border-b border-gray-200 px-6 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="break-words text-base font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
          </div>
          <button type="button" className={iconButton} disabled={busy} onClick={close} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
        {(asking || footer) && (
          <footer className="border-t border-gray-200 bg-gray-50 px-6 py-4">
            {asking ? (
              <div role="alert" className="flex flex-wrap items-center justify-end gap-2">
                <p className="mr-auto text-sm font-semibold text-gray-700">{discard.question}</p>
                <button ref={stayRef} type="button" className={secondaryButton} onClick={() => setAsking(false)}>{discard.stay}</button>
                <button type="button" className={dangerButton} onClick={onClose}>{discard.leave}</button>
              </div>
            ) : typeof footer === "function" ? footer(close) : footer}
          </footer>
        )}
      </form>
    </Modal>
  );
}

export function ConfirmDialog({ title, children, confirmLabel, confirmClass, confirmDisabled, busy, error, onConfirm, onClose }) {
  const titleId = useId();
  return (
    <Modal onClose={onClose} labelledBy={titleId} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl">
      <form onSubmit={(event) => { event.preventDefault(); onConfirm(); }}>
        <div className="space-y-3 px-5 py-5">
          <h2 id={titleId} className="break-words text-base font-bold">{title}</h2>
          <div className="space-y-3 text-sm leading-6 text-gray-600">{children}</div>
          <ErrorNote message={error} />
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3">
          <button type="button" className={secondaryButton} onClick={onClose}>Go back</button>
          <button type="submit" className={confirmClass} disabled={busy || confirmDisabled}>{confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ErrorNote({ message }) {
  if (!message) return null;
  return <p role="alert" className="break-words rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>;
}

export function Field({ label, hint, children }) {
  return (
    <label className="block text-sm font-semibold text-gray-700">
      <span className="mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs font-normal text-gray-500">{hint}</span>}
    </label>
  );
}
