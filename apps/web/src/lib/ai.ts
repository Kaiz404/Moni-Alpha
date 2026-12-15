'use client';

import { createAiClient, type AiClient } from '@repo/ai';
import { moniStore } from '@/lib/moni-store';

const AI_API_URL = process.env.NEXT_PUBLIC_AI_API_URL?.replace(/\/$/, '') ?? '';

const unavailable: AiClient = {
  extractFromText: async () => ({ status: 'unavailable', reason: 'no AI gateway' }),
  extractFromImage: async () => ({ status: 'unavailable', reason: 'no AI gateway' }),
  extractFromNotification: async () => ({ status: 'unavailable', reason: 'no AI gateway' }),
  analyzeFinances: async () => ({ status: 'unavailable', reason: 'no AI gateway' }),
  chatStep: async () => ({ status: 'unavailable', reason: 'no AI gateway' }),
  suggestBudget: async () => ({ status: 'unavailable', reason: 'no AI gateway' }),
};

export function webAiClient(): AiClient {
  if (!AI_API_URL) return unavailable;
  const supabase = moniStore().supabase;
  return createAiClient({
    baseUrl: AI_API_URL,
    getAccessToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
    // The web reads a picked photo as a JPEG data URL (`lib/receipt-read.ts`); the backend takes it as it is.
    encodeImage: async (uri) => (uri.startsWith('data:image/') ? { imageBase64: uri } : null),
  });
}
