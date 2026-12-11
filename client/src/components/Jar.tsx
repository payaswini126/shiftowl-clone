import { money, type BucketRow } from '../api';

/** An SVG jar that fills to the share of its budget already spent (overflow tints coral). */
export function Jar({ b, savings = false }: { b: BucketRow; savings?: boolean }) {
  const used = b.budget ? b.spent / b.budget : 0; const level = Math.min(1, used);
  const over = used > 1 && !savings;
  const top = 24 + (1 - level) * 116;
  return (
    <figure className="jar">
      <svg viewBox="0 0 120 150" role="img" aria-label={`${b.name}: ${money(b.spent)} of ${money(b.budget)} (${Math.round(used * 100)}%)`}>
        <defs><clipPath id={`jar-${b.id}`}><path d="M28 18 H92 Q92 28 108 36 V128 Q108 142 94 142 H26 Q12 142 12 128 V36 Q28 28 28 18 Z" /></clipPath></defs>
        <path d="M28 18 H92 Q92 28 108 36 V128 Q108 142 94 142 H26 Q12 142 12 128 V36 Q28 28 28 18 Z" fill="#fff" />
        <g clipPath={`url(#jar-${b.id})`}>
          <rect className="jar__fill" x="0" y={top} width="120" height="150" fill={over ? '#F26B5B' : b.color} />
          <path className="jar__wave" d={`M0 ${top} Q15 ${top - 5} 30 ${top} T60 ${top} T90 ${top} T120 ${top} V${top + 8} H0 Z`} fill={over ? '#F26B5B' : b.color} />
        </g>
        <path d="M28 18 H92 Q92 28 108 36 V128 Q108 142 94 142 H26 Q12 142 12 128 V36 Q28 28 28 18 Z" fill="none" stroke="#1E1B3A" strokeWidth="4" />
        <rect x="22" y="6" width="76" height="14" rx="5" fill="#1E1B3A" />
        <text x="60" y="92" textAnchor="middle" className="jar__pct">{Math.round(used * 100)}%</text>
      </svg>
      <figcaption>
        <span className="jar__name">{b.name} <small>{b.pct}%</small></span>
        <span className="jar__nums">{money(b.spent)} <small>of {money(b.budget)}</small></span>
        <span className={`jar__left ${b.left < 0 ? (savings ? 'is-good' : 'is-over') : ''}`}>{b.left >= 0 ? `${money(b.left)} left` : savings ? `${money(-b.left)} ahead 🎉` : `${money(-b.left)} over`}</span>
      </figcaption>
    </figure>
  );
}
