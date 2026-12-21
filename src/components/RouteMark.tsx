export function RouteMark({ size = 38 }: { size?: number }) {
  return (
    <svg
      className="route-mark"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="2" strokeDasharray="3.2 4.4" strokeLinecap="round" />
      <path d="M13 31c5-9 11-13 22-15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
      <circle cx="13.5" cy="31" r="3.6" fill="var(--paper-hi)" stroke="currentColor" strokeWidth="2" />
      <circle cx="34.8" cy="16.2" r="4.4" fill="var(--stamp)" />
      <path d="M33 16.4l1.4 1.5 2.4-2.8" stroke="var(--paper-hi)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
