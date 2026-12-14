import type { Change } from '@legendapp/state';
import type { PersistMetadata, PersistOptions } from '@legendapp/state/sync';

import { memoryPersist, type MoniPersist } from '../persist';

/**
 * A device's storage that stops taking writes once the app is killed. `disk` is what the next launch
 * reads.
 */
export function killablePersist() {
  const live = memoryPersist();
  const disk = memoryPersist();
  let killed = false;
  const plugin = Object.create(live.plugin) as MoniPersist['plugin'];
  plugin.set = (table: string, changes: Change[], config: PersistOptions) => {
    if (!killed) disk.plugin.set(table, structuredClone(changes), config);
    return live.plugin.set(table, changes, config);
  };
  plugin.setMetadata = (table: string, metadata: PersistMetadata, config: PersistOptions) => {
    if (!killed) disk.plugin.setMetadata(table, structuredClone(metadata), config);
    return live.plugin.setMetadata(table, metadata, config);
  };
  return {
    persist: {
      plugin,
      flags: {
        getString: disk.flags.getString,
        set: (key, value) => void (killed || disk.flags.set(key, value)),
        clearAll: () => void (killed || disk.flags.clearAll()),
      },
    } satisfies MoniPersist,
    disk,
    kill: () => {
      killed = true;
    },
  };
}
