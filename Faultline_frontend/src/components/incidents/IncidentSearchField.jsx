import { Search } from "lucide-react";

export default function IncidentSearchField({ label, value, onChange }) {
  return (
    <label className="relative max-w-full">
      <Search size={14} className="absolute left-3 top-2.5 text-gray-400" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search ID, title, type, service…"
        aria-label={label}
        className="w-64 max-w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm"
      />
    </label>
  );
}
