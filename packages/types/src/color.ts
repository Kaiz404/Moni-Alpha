import { z } from 'zod';

/** A stored `#rrggbb` colour. */
export const hexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
