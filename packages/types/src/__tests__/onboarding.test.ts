import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { ONBOARDING_STEPS } from '../onboarding';

const read = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8');
const quoted = (list: string | undefined) => [...(list ?? '').matchAll(/'([a-z_]+)'/g)].map(([, step]) => step);

describe('the onboarding steps', () => {
  it('are the ones record_onboarding_step accepts, in the same order', () => {
    const migration = read('supabase/migrations/20261206130000_onboarding_steps.sql');
    expect(quoted(migration.match(/step NOT IN \(([^)]*)\)/)?.[1])).toEqual([...ONBOARDING_STEPS]);
  });

  it('are the rows of the funnel query, in the same order', () => {
    const funnel = read('supabase/queries/onboarding-funnel.sql');
    expect(quoted(funnel.match(/unnest\(ARRAY\[([^\]]*)\]/)?.[1])).toEqual([...ONBOARDING_STEPS]);
  });
});
