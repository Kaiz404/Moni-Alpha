import { z } from 'zod/v4';

import { defineTool } from './types';

/** The way out of a conversation for a new record: the app reads the words as Add would. */
export const handToAdd = defineTool({
  name: 'hand_to_add',
  description:
    'The user wants to record a new spend, income or transfer, not ask or split. Pass their words.',
  label: 'Handing it to Add',
  kind: 'draft',
  input: z.strictObject({
    text: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .describe('The user\'s words for the new record, such as "lunch 12" or "got paid 3000".'),
  }),
  run(_ctx, { text }) {
    return {
      result: { handed: true, note: 'The app opens these words in Add for the user to check. Reply in one short line.' },
      drafts: [{ kind: 'capture', text }],
    };
  },
});
