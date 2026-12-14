import { writeFileSync } from 'node:fs';

import { currenciesJson } from '../src/currencies';

const out = new URL('../../../apps/backend/internal/chat/currencies.json', import.meta.url);
writeFileSync(out, currenciesJson());
console.log(`wrote ${out.pathname}`);
