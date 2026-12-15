import { createAiClient, type AiClient } from '@repo/ai';

import { AI_BACKEND_CONFIGURED, aiBackend } from './config';
import { buildImagePayload } from './image-payload';
import { mockAiClient } from './mock';

/** Moni's AI: the Go gateway once `EXPO_PUBLIC_AI_API_URL` is set, the mock until then. */
export function getAiClient(): AiClient {
  return AI_BACKEND_CONFIGURED
    ? createAiClient({ ...aiBackend, encodeImage: buildImagePayload })
    : mockAiClient;
}
