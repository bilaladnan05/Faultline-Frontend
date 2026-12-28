import { runStatus } from "./playbookView";

export default function RunBadge({ status }) {
  const { label, pill, dot } = runStatus(status);
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />{label}
    </span>
  );
}
