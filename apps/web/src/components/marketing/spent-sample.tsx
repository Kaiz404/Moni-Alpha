import { Bubble } from '@/components/ledger/glyph';
import { RING_STROKE, ringArc } from '@/lib/home-charts';
import './spent-sample.css';

const BOX = 148;
const TOTAL = 1116.2;

const CATEGORIES = [
  { name: 'Food & Dining', icon: 'silverware-fork-knife', fill: 'var(--color-coral)', spent: 349.8 },
  { name: 'Groceries', icon: 'cart', fill: 'var(--color-mint)', spent: 293.8 },
  { name: 'Shopping', icon: 'shopping', fill: 'var(--color-peach)', spent: 260.2 },
  { name: 'Other', icon: 'dots-horizontal', fill: 'var(--color-category-other)', spent: 212.4 },
];

/** Home's rings hero with sample figures: October spent, by category. `small` fits the hero's phone. */
export function SpentSample({ small = false, label }: { small?: boolean; label: string }) {
  return (
    <div className="spent-sample" data-small={small || undefined}>
      <svg className="ss-rings" viewBox={`0 0 ${BOX} ${BOX}`}>
        {CATEGORIES.map(({ name, fill, spent }, index) => {
          const { d, radius } = ringArc(BOX, index, spent / TOTAL);
          return (
            <g key={name} fill="none" strokeWidth={RING_STROKE}>
              <circle cx={BOX / 2} cy={BOX / 2} r={radius} className="ss-track" />
              <path d={d} pathLength={100} className="ss-arc" style={{ stroke: fill }} />
            </g>
          );
        })}
      </svg>
      <div className="ss-side">
        <span className="ss-label">{label}</span>
        <span className="ss-amount num">
          <small>RM</small>1,116<small>.20</small>
        </span>
        <div className="ss-legend">
          {CATEGORIES.map(({ name, icon, fill, spent }) => (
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
