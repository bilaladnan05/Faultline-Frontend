import { useId, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { Modal } from "../ui/Overlay";

/**
 * Confirms a cluster uninstall by making the admin type the cluster's name, so a
 * misclick on the wrong card cannot remove Faultline from a cluster.
 *
 * Escape, the close button, Cancel and a backdrop click all dismiss it without doing anything.
 */
export default function UninstallClusterDialog({ cluster, onCancel, onConfirm }) {
  const [typed, setTyped] = useState("");
  const titleId = useId();
  const inputId = useId();
  const name = cluster.name || cluster.clusterId;
  const matches = typed.trim() === name;

  const submit = (event) => {
    event.preventDefault();
    if (matches) onConfirm(cluster);
  };

  return (
    <Modal onClose={onCancel} labelledBy={titleId} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl">
      <form onSubmit={submit}>
        <div className="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <AlertTriangle size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-sm font-bold text-gray-900">
              Uninstall Faultline from {name}?
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              This removes Faultline collectors and its cluster registration. Your application
              workloads are not changed.
            </p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close" className="text-gray-500 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-2 px-5 py-4">
          <label htmlFor={inputId} className="block text-xs font-semibold text-gray-700">
            Type <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-gray-900">{name}</span> to confirm
          </label>
          <input
            id={inputId}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            data-autofocus
            autoComplete="off"
            spellCheck={false}
            placeholder={name}
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-sm placeholder:text-gray-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>

        <div className="flex justify-end gap-2 rounded-b-xl border-t border-gray-100 bg-gray-50 px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-gray-200 bg-white px-4 py-1.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!matches}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 size={13} /> Uninstall cluster
          </button>
        </div>
      </form>
    </Modal>
  );
}
