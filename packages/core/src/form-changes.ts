/** The words of the ask before leaving a form with unsaved changes (#264), phone sheet and web dialog alike. */
export const DISCARD_CHANGES = {
  title: 'Discard changes?',
  keep: 'Keep editing',
  discard: 'Discard',
} as const;

/**
 * Whether a form's values differ from the ones it opened with. Plain data compared by value, so a
 * field changed and changed back counts as unchanged, and a key set to undefined matches a missing one.
 */
export function formChanged(opened: unknown, now: unknown): boolean {
  return !sameValue(opened, now);
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => sameValue(item, b[index]));
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) if (!sameValue(left[key], right[key])) return false;
  return true;
}
