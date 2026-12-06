/**
 * The phone's and the web's own chat code, loaded so a conversation runs through the same builders
 * the apps use. The phone's thread store needs React Native's MMKV and the profile store; both are
 * swapped for in-memory stand-ins before the phone's modules load, and the profile's timezone falls
 * back to the process's TZ, which the task sets per ledger.
 */
import { registerHooks } from 'node:module';

const stubs: Record<string, string> = {
  'react-native-mmkv': new URL('./stubs/mmkv.mjs', import.meta.url).href,
  '@/lib/store': new URL('./stubs/store.mjs', import.meta.url).href,
};

registerHooks({
  resolve(specifier, context, next) {
    const url = stubs[specifier];
    return url ? { url, format: 'module', shortCircuit: true } : next(specifier, context);
  },
});

export const phone = await import('../../../apps/mobile/lib/ai/chat/messages.ts');
export const phoneSessions = await import('../../../apps/mobile/lib/ai/chat/sessions.ts');
export const webThread = await import('../../../apps/web/src/lib/chat-thread.ts');
export const webAgent = await import('../../../apps/web/src/lib/chat-agent.ts');
