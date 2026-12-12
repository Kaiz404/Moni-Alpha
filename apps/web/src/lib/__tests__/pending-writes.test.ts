import { observable, observe, syncState, when } from '@legendapp/state';
import { synced } from '@legendapp/state/sync';
import { describe, expect, it } from 'vitest';
import { pendingWrites, warnWhilePending } from '../pending-writes';

/** A synced table whose writes reach the server only when `land` is called. */
function heldTable() {
  let land = () => {};
  const table$ = observable<Record<string, { id: string; note: string }>>(
    synced({
      initial: {},
      set: () =>
        new Promise<void>((resolve) => {
          land = resolve;
        }),
    }),
  );
  observe(() => table$.get());
  return { table$, land: () => land() };
}

/** Whether leaving the tab now would ask first. */
function asks(warn: (event: BeforeUnloadEvent) => void): boolean {
  const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
  warn(event);
  return event.defaultPrevented;
}

describe('warnWhilePending', () => {
  it('asks before leaving while a write is out, and stays quiet once it lands', async () => {
    const { table$, land } = heldTable();
    const warn = warnWhilePending([table$]);
    expect(asks(warn)).toBe(false);

    table$.assign({ a: { id: 'a', note: 'Lunch' } });
    await when(() => syncState(table$).numPendingSets.get() === 1);
    expect(pendingWrites([table$])).toBe(1);
    expect(asks(warn)).toBe(true);

    land();
    await when(() => syncState(table$).numPendingSets.get() === 0);
    expect(pendingWrites([table$])).toBe(0);
    expect(asks(warn)).toBe(false);
  });

  it('counts writes out across every table', async () => {
    const one = heldTable();
    const two = heldTable();
    one.table$.assign({ a: { id: 'a', note: 'Lunch' } });
    two.table$.assign({ b: { id: 'b', note: 'Fuel' } });
    await when(() => pendingWrites([one.table$, two.table$]) === 2);
    one.land();
    await when(() => pendingWrites([one.table$, two.table$]) === 1);
    expect(asks(warnWhilePending([one.table$, two.table$]))).toBe(true);
    two.land();
    await when(() => pendingWrites([one.table$, two.table$]) === 0);
    expect(asks(warnWhilePending([one.table$, two.table$]))).toBe(false);
  });
});
