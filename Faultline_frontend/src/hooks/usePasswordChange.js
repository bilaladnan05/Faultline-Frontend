import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { passwordPolicyError } from "../auth/passwordPolicy";

/** State and rules for replacing the signed-in user's password. `submit` resolves to the updated user, or null. */
export function usePasswordChange() {
  const { changePassword } = useAuth();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const policyError = passwordPolicyError(form.next);
  const mismatch = form.confirm.length > 0 && form.next !== form.confirm;
  const sameAsCurrent = form.next.length > 0 && form.next === form.current;
  const canSubmit = form.current.length > 0 && !policyError && form.next === form.confirm && !sameAsCurrent && !busy;

  const submit = async () => {
    if (!canSubmit) return null;
    setError("");
    setBusy(true);
    try {
      return await changePassword(form.current, form.next);
    } catch (caught) {
      setError(
        caught?.status === 401
          ? "That current password is not correct."
          : caught?.isNetwork
            ? "Cannot reach the service. Please try again."
            : caught?.message || "Could not change the password.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { form, set, error, busy, policyError, mismatch, sameAsCurrent, canSubmit, submit };
}
