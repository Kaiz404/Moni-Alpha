'use client';

import { Select } from '@/components/controls/select';
import { Icon } from '@/components/icon';
import { UNDER_AGE } from '@/lib/auth-form';
import { FieldError } from './fields';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** W2-Auth's Date of birth: a month and a year, never the day, with the 18+ line or the refusal under them. The field says the month short, as the phone's does, so December fits at 390. */
export function BirthMonthFields({
  month,
  year,
  underAge,
  onMonth,
  onYear,
}: {
  month: string;
  year: string;
  underAge: boolean;
  onMonth: (month: string) => void;
  onYear: (year: string) => void;
}) {
  const thisYear = new Date().getFullYear();
  return (
    <div>
      <span className="label" id="dob-label">
        Date of birth
      </span>
      <div className="auth-row" role="group" aria-labelledby="dob-label">
        <Select
          label="Month"
          className="field"
          invalid={underAge}
          lead={<Icon name="calendar-blank-outline" size={20} />}
          value={month || null}
          text={month ? MONTHS[Number(month) - 1]?.slice(0, 3) : undefined}
          options={MONTHS.map((label, i) => ({ value: String(i + 1).padStart(2, '0'), label }))}
          onChange={onMonth}
        />
        <Select
          label="Year"
          className="field"
          invalid={underAge}
          value={year || null}
          options={Array.from({ length: 100 }, (_, i) => String(thisYear - i)).map((value) => ({ value, label: value }))}
          onChange={onYear}
        />
      </div>
      {underAge ? (
        <FieldError>{UNDER_AGE}</FieldError>
      ) : (
        <p className="meta" style={{ margin: '6px 0 0' }}>
          Moni is for people 18 and over. We keep only the month and year.
        </p>
      )}
    </div>
  );
}
