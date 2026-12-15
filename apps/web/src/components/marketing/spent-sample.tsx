import { Bubble } from '@/components/ledger/glyph';
import { heroRings } from '@repo/core';
import './spent-sample.css';

const BOX = 148;
const TOTAL = 1116.2;

const CATEGORIES = [
  { name: 'Food & Dining', icon: 'silverware-fork-knife', fill: 'var(--color-coral)', spent: 349.8 },
  { name: 'Groceries', icon: 'cart', fill: 'var(--color-mint)', spent: 293.8 },
  { name: 'Shopping', icon: 'shopping', fill: 'var(--color-peach)', spent: 260.2 },
  { name: 'Transport', icon: 'car', fill: 'var(--color-sky)', spent: 212.4 },
];

const RINGS = heroRings(
  CATEGORIES.map(({ name, spent }) => ({ categoryId: name, amountMinor: Math.round(spent * 100) })),
  BOX,
);
/** Home's ranked list stops at three rows. */
const LISTED = CATEGORIES.slice(0, 3);

/** Home's rings hero with sample figures: October spent, by category. `small` fits the hero's phone. */
export function SpentSample({ small = false, label }: { small?: boolean; label: string }) {
  return (
    <div className="spent-sample" data-small={small || undefined}>
      <svg className="ss-rings" viewBox={`0 0 ${BOX} ${BOX}`}>
        {CATEGORIES.map(({ name, fill, spent }, index) => (
          <g key={name} fill="none" strokeWidth={RINGS.stroke}>
            <circle cx={BOX / 2} cy={BOX / 2} r={RINGS.radii[index]} className="ss-track" />
            <circle
              cx={BOX / 2}
              cy={BOX / 2}
              r={RINGS.radii[index]}
              pathLength={100}
              transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
              className="ss-arc"
              style={{ stroke: fill, strokeDasharray: `${(spent / TOTAL) * 100} 100` }}
            />
          </g>
        ))}
      </svg>
      <div className="ss-side">
        <span className="ss-label">{label}</span>
        <span className="ss-amount num">
          <small>RM</small>1,116<small>.20</small>
        </span>
        <div className="ss-legend">
          {LISTED.map(({ name, icon, fill, spent }) => (
            <span key={name} className="ss-row">
              <Bubble icon={icon} color={fill} size={small ? 18 : 22} />
              <span className="ss-name">{name}</span>
              <span className="ss-value num">RM{spent.toFixed(2)}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
