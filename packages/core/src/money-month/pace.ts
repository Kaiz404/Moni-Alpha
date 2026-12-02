import type { MinorAmount } from '@repo/types';

import { daysInMonth, type MonthKey } from '../calendar';

/** The budget spread evenly over the month, floored to a minor unit. */
export function evenPace(budgetMinor: number, month: MonthKey): MinorAmount {
  return Math.floor(budgetMinor / daysInMonth(month)) as MinorAmount;
}

/** How many of the days spent at or under even pace. */
export function daysAtOrUnderPace(values: ArrayLike<number>, evenPaceMinor: number): number {
  let count = 0;
  for (let day = 0; day < values.length; day++) if (values[day]! <= evenPaceMinor) count++;
  return count;
}
