import { writeFileSync } from 'node:fs';

import { agentToolsJson } from '../src/chat/agent/tools';

const out = new URL('../../../apps/backend/internal/chat/agent_tools.json', import.meta.url);
writeFileSync(out, agentToolsJson());
console.log(`wrote ${out.pathname}`);
