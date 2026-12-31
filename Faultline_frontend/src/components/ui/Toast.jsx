import { useState, useEffect } from "react";
import { AlertTriangle, CheckCircle, X } from "lucide-react";
import { setToastHandler } from "../../utils/toast";

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    setToastHandler((msg, type) => {
      const id = Date.now();
      setToasts((t) => [...t, { id, msg, type }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === "error" ? 8000 : 3500);
    });
    return () => setToastHandler(null);
  }, []);

  return (
    <div aria-live="polite" className="fixed bottom-6 right-6 flex flex-col gap-2 z-50">
      {toasts.map((t) => (
        <div key={t.id} role={t.type === "error" ? "alert" : undefined} className="flex items-center gap-3 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium">
          {t.type === "error"
            ? <AlertTriangle size={16} className="text-red-400 flex-shrink-0" aria-hidden="true" />
            : <CheckCircle size={16} className="text-green-400 flex-shrink-0" aria-hidden="true" />}
          {t.msg}
          <button type="button" aria-label="Dismiss message" onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))} className="ml-2 text-gray-400 hover:text-white">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
