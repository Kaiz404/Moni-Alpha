'use client';

import { createContext, useContext } from 'react';
import type { ViewPrefs } from '@repo/types';
import type { CommandAction } from '@/lib/commands';
import type { ShortcutAction } from '@/lib/keys';
import type { GuideSeed } from '@/lib/onboarding/guide-start';

export type ShellAction = CommandAction | ShortcutAction | { kind: 'account' } | { kind: 'closePane'; saved?: true };

export type ShellUser = {
  id: string;
  name: string;
  email: string;
  initial: string;
  /** The sign-in provider's photo, such as Google's; null for an email sign-in. */
  photoUrl: string | null;
  currency: string;
  /** Whether the profile stores a main currency; `currency` falls back to MYR when it doesn't. */
  currencyStored: boolean;
  /** The profile's finance timezone; null reads days in the browser's zone. */
  zone: string | null;
  /** The account's view choices as the server read them, for the first render. */
  viewPrefs: ViewPrefs;
};

export type Pane = 'chat' | 'add' | null;

export type ShellApi = {
  user: ShellUser;
  pane: Pane;
  run: (action: ShellAction, origin?: HTMLElement | null) => void;
  /** A link to `href` that keeps the docked Moni chat open. */
  hrefWithPane: (href: string) => string;
  /** Where the onboarding guide stood when the server rendered the page. */
  guide: GuideSeed;
};

export const ShellContext = createContext<ShellApi | null>(null);

export function useShellApi(): ShellApi {
  const api = useContext(ShellContext);
  if (!api) throw new Error('useShellApi needs the app shell');
  return api;
}
