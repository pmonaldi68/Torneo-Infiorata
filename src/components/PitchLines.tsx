/**
 * Decorative football pitch line art (mowing stripes + markings) drawn with `currentColor`,
 * so it can inherit any colour from the existing Cynthia 1920 palette.
 */
export function PitchLines({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 105 68"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.7"
      aria-hidden="true"
      className={className}
    >
      <g fill="currentColor" stroke="none" opacity="0.3">
        <rect x="1" y="1" width="103" height="6.5" />
        <rect x="1" y="14" width="103" height="6.5" />
        <rect x="1" y="27" width="103" height="6.5" />
        <rect x="1" y="40" width="103" height="6.5" />
        <rect x="1" y="53" width="103" height="6.5" />
      </g>
      <g vectorEffect="non-scaling-stroke">
        <rect x="1" y="1" width="103" height="66" rx="0.6" />
        <line x1="52.5" y1="1" x2="52.5" y2="67" />
        <circle cx="52.5" cy="34" r="9.15" />
        <circle cx="52.5" cy="34" r="0.55" fill="currentColor" stroke="none" />
        <rect x="1" y="13.84" width="16.5" height="40.32" />
        <rect x="1" y="24.84" width="5.5" height="18.32" />
        <path d="M17.5 26.72A9.15 9.15 0 0 1 17.5 41.28" />
        <rect x="87.5" y="13.84" width="16.5" height="40.32" />
        <rect x="98.5" y="24.84" width="5.5" height="18.32" />
        <path d="M87.5 26.72A9.15 9.15 0 0 0 87.5 41.28" />
        <path d="M1 5.5A4.5 4.5 0 0 1 5.5 1" />
        <path d="M99.5 1A4.5 4.5 0 0 1 104 5.5" />
        <path d="M104 62.5A4.5 4.5 0 0 1 99.5 67" />
        <path d="M5.5 67A4.5 4.5 0 0 1 1 62.5" />
      </g>
    </svg>
  );
}
