export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <ellipse cx="17" cy="19" rx="13" ry="12" fill="#6FA8F5" stroke="#1E1B3A" strokeWidth="2" />
      <path d="M9 21 Q17 30 26 20 Q20 24 13 20 Z" fill="#BDEFD5" stroke="#1E1B3A" strokeWidth="1.6" />
      <circle cx="13" cy="15" r="2.2" fill="#fff" stroke="#1E1B3A" strokeWidth="1.4" /><circle cx="13.4" cy="15.3" r="1" fill="#1E1B3A" />
      <circle cx="21" cy="15" r="2.2" fill="#fff" stroke="#1E1B3A" strokeWidth="1.4" /><circle cx="21.4" cy="15.3" r="1" fill="#1E1B3A" />
      <path d="M15.5 18.5 L18.5 18.5 L17 21.5 Z" fill="#F9D65C" stroke="#1E1B3A" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M17 7 Q15 3 12 4 M17 7 Q19 2.5 22 4" fill="none" stroke="#1E1B3A" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
