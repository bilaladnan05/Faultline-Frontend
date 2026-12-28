import { useCallback, useState } from "react";
import { showToast } from "../../utils/toast";

/** Runs one mutation, then refreshes the page data. Resolves to whether it succeeded. */
export function useAction(refetch) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(async (action, success) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refetch();
      showToast(success);
      return true;
    } catch (caught) {
      setError(caught.message || "The request failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [refetch]);

  const clearError = useCallback(() => setError(null), []);
  return { busy, error, run, clearError };
}
