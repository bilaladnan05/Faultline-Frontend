export default function YamlBlock({ content, label = "Playbook YAML" }) {
  return <pre tabIndex={0} aria-label={label} className="max-h-96 overflow-auto rounded-lg border border-gray-200 bg-gray-50 p-4 font-mono text-[13px] leading-6 text-gray-800">{content}</pre>;
}
