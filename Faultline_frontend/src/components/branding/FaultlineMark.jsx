export function FaultlineMark({ size = 24, className = "", title }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : "true"}
    >
      {title ? <title>{title}</title> : null}
      <path
        d="M2.5 15.5L7.1 7.4L9.9 12L13.1 4L21.5 15.5"
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M2.5 19.5H21.5" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
