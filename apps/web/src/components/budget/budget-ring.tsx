import type { BudgetNote } from '@repo/core';
import { Bubble } from '@/components/ledger/glyph';

const BOX = 36;
const STROKE = 3;
const RADIUS = (BOX - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** A category's bubble wearing its budget, as on the phone: Ink 2 arc for the share spent, full Coral over. */
export function BudgetRing({
  icon,
  color,
  note,
}: {
  icon: string | null;
  color: string | null;
  note: BudgetNote;
}) {
  return (
    <span className="budget-ring">
      {note.ratio !== null && (
        <svg
          width={BOX}
          height={BOX}
          viewBox={`0 0 ${BOX} ${BOX}`}
          aria-hidden="true"
        >
          <circle
            cx={BOX / 2}
            cy={BOX / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--color-track)"
            strokeWidth={STROKE}
          />
          {note.ratio > 0 && (
            <circle
              className="budget-ring-arc"
              cx={BOX / 2}
              cy={BOX / 2}
              r={RADIUS}
              fill="none"
              stroke={
                note.tone === 'over'
                  ? 'var(--color-coral)'
                  : 'var(--color-ink-2)'
              }
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${LENGTH * note.ratio} ${LENGTH}`}
              transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
            />
          )}
        </svg>
      )}
      <Bubble
        icon={icon}
        color={color}
        size={26}
        glyph={14}
      />
    </span>
  );
}
