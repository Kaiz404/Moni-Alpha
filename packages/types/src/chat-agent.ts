import { z } from 'zod';

import { chatHistoryMessageSchema, moniToneSchema } from './chat';
import { financeAssistantToolSnapshotSchema } from './finance-snapshot';

/**
 * Agentic Ask Moni, `POST /v1/chat/step`. The app drives the loop: it sends the question, the model
 * answers or asks for tools, the app runs the tools on its own ledger and sends the results back.
 * The backend keeps nothing between steps.
 */

export const AGENT_MAX_ROUNDS = 3;
export const AGENT_MAX_CALLS = 8;

export const agentToolCallSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(64),
  /** The model's JSON arguments, as text. */
  arguments: z.string().max(8000),
});

export const agentTurnSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('assistant'), calls: z.array(agentToolCallSchema).min(1).max(AGENT_MAX_CALLS) }),
  z.object({
    role: z.literal('tool'),
    callId: z.string().min(1).max(128),
    name: z.string().min(1).max(64),
    /** The tool's JSON result, money already written the way the app shows it. */
    content: z.string().max(12000),
  }),
]);

export const chatStepRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  snapshot: financeAssistantToolSnapshotSchema,
  history: z.array(chatHistoryMessageSchema).max(12).optional(),
  tone: moniToneSchema.optional(),
  /** What happened so far in this question: the model's tool calls and the app's results, in order. */
  turns: z.array(agentTurnSchema).max(2 * AGENT_MAX_ROUNDS + AGENT_MAX_CALLS),
});

export const chatStepAnswerSchema = z.object({
  status: z.literal('ok'),
  kind: z.literal('answer'),
  reply: z.string().max(2000),
  modelId: z.string(),
});

export const chatStepToolsSchema = z.object({
  status: z.literal('ok'),
  kind: z.literal('tools'),
  calls: z.array(agentToolCallSchema).min(1).max(AGENT_MAX_CALLS),
  modelId: z.string(),
});

export const chatStepUnavailableSchema = z.object({ status: z.literal('unavailable'), reason: z.string() });

export const chatStepResultSchema = z.union([chatStepAnswerSchema, chatStepToolsSchema, chatStepUnavailableSchema]);

export type AgentToolCall = z.infer<typeof agentToolCallSchema>;
export type AgentTurn = z.infer<typeof agentTurnSchema>;
export type ChatStepRequest = z.infer<typeof chatStepRequestSchema>;
export type ChatStepResult = z.infer<typeof chatStepResultSchema>;
