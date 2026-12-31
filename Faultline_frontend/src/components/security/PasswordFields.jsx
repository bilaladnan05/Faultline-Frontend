import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { PASSWORD_POLICY_HINT } from "../../auth/passwordPolicy";
import { inputClass } from "../ui/styles";

/** `password` is the value of usePasswordChange(). */
export default function PasswordFields({ password, currentLabel = "Current password" }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <Field
        id="current-password"
        label={currentLabel}
      >
        <input
          id="current-password"
          type={show ? "text" : "password"}
          value={password.form.current}
          onChange={password.set("current")}
          autoComplete="current-password"
          className={inputClass}
          placeholder="••••••••"
        />
      </Field>

      <Field
        id="new-password"
        label="New password"
        error={
          password.policyError
            ? password.policyError
            : password.sameAsCurrent
              ? "Must be different from your current password."
              : null
        }
        hint={PASSWORD_POLICY_HINT}
      >
        <div className="relative">
          <input
            id="new-password"
            type={show ? "text" : "password"}
            value={password.form.next}
            onChange={password.set("next")}
            autoComplete="new-password"
            aria-invalid={Boolean(password.policyError || password.sameAsCurrent)}
            className={`${inputClass} pr-10`}
            placeholder="••••••••"
          />
          <button
            type="button"
            onClick={() => setShow((value) => !value)}
            aria-label={show ? "Hide passwords" : "Show passwords"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-600"
          >
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </Field>

      <Field
        id="confirm-password"
        label="Confirm new password"
        error={password.mismatch ? "The two passwords do not match." : null}
      >
        <input
          id="confirm-password"
          type={show ? "text" : "password"}
          value={password.form.confirm}
          onChange={password.set("confirm")}
          autoComplete="new-password"
          aria-invalid={password.mismatch}
          className={inputClass}
          placeholder="••••••••"
        />
      </Field>
    </>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-600 mt-1">{error}</p>
      ) : hint ? (
        <p className="text-xs text-gray-500 mt-1">{hint}</p>
      ) : null}
    </div>
  );
}
