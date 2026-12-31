import { usePasswordChange } from "../../hooks/usePasswordChange";
import { showToast } from "../../utils/toast";
import { Drawer, ErrorNote } from "../ui/Overlay";
import { primaryButton, secondaryButton } from "../ui/styles";
import PasswordFields from "./PasswordFields";

export default function ChangePasswordDrawer({ onClose }) {
  const password = usePasswordChange();
  const save = async () => {
    if (!(await password.submit())) return;
    showToast("Password changed");
    onClose();
  };
  return (
    <Drawer
      title="Change password"
      dirty={Object.values(password.form).some(Boolean)}
      busy={password.busy}
      onClose={onClose}
      onSubmit={save}
      footer={(close) => (
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} disabled={password.busy} onClick={close}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={!password.canSubmit}>{password.busy ? "Saving…" : "Change password"}</button>
        </div>
      )}
    >
      <ErrorNote message={password.error} />
      <PasswordFields password={password} />
    </Drawer>
  );
}
