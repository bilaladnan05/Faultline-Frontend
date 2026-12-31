import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { iconButton, secondaryButton } from "./styles";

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

export function Drawer({ title, subtitle, onClose, onSubmit, footer, children }) {
  const titleId = useId();
  return (
    <Modal onClose={onClose} labelledBy={titleId} className="ml-auto h-dvh max-h-none w-full max-w-2xl">
      <form className="flex h-full flex-col" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
        <header className="flex items-start gap-3 border-b border-gray-200 px-6 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="break-words text-base font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
          </div>
          <button type="button" className={iconButton} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
        <footer className="border-t border-gray-200 bg-gray-50 px-6 py-4">{footer}</footer>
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
