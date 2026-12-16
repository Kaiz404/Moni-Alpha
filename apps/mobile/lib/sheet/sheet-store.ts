import { useSyncExternalStore } from 'react';
import { Keyboard } from 'react-native';
import type { MinorAmount, TransactionType } from '@repo/types';

import type { IconSymbolName } from '@/components/ui/icon-symbol';
import type { WalletKind } from '@/constants/wallet-form';
import type { GridLayout } from '@/lib/dates/grid-pages';
import type { PlacePick } from '@/lib/capture/entry-place';
import type { PastPlaceInput } from '@/lib/capture/place-search';
import type { LocationRoute } from '@/lib/location/background-location';
import type { SettingsGuide } from '@/lib/notifications/battery';
import type { PermissionKind } from '@/lib/permissions/ask-for-permission';
import type { ActivityKind, ActivityRange } from '@repo/core';
import type { TransactionLocationSnapshot } from '@/lib/transactions/prefetch-location';
/** A category tile with this month's spending in the sheet's currency. */
export type CategoryTile = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  /** The user's own category: its colour fills the bubble, as CategoryBubble draws it. */
  custom: boolean;
  spentMinor: MinorAmount;
  budgetMinor: MinorAmount | null;
};

export type WalletOption = {
  id: string;
  name: string;
  currency: string;
  type: string | null;
  icon: string | null;
  color: string | null;
  cardStyleId: string | null;
};

export type NotificationApp = { packageName: string; label: string };

/** What a report is about: the app, or one of Moni chat's AI answers with the question it answered. */
export type ReportSubject =
  | { kind: 'problem' }
  | { kind: 'ai_answer'; answer: string; question: string | null; chatMessageId: string };

/** The four rows of the + chooser. */
export type CaptureChoice = 'type' | 'scan' | 'say' | 'ask';

/** Each sheet kind: what the caller passes in, and what the sheet resolves to when the user picks. */
type Sheets = {
  category: {
    request: {
      title: string;
      currency: string;
      categories: CategoryTile[];
      selectedId: string | null;
      /** Best first, from `guessCategory`: shown above the grid under Suggested while nothing is picked. */
      suggestedIds?: readonly string[];
      /** Shows the New category tile; the sheet closes before it runs. */
      onCreate?: () => void;
      /** The "Not counted in budgets" choices under the grid; the sheet closes before each runs. */
      onTransfer?: () => void;
      onDebtPayment?: () => void;
    };
    result: string;
  };
  wallet: {
    request: {
      title: string;
      wallets: WalletOption[];
      /** Null picks the none row when there is one; left out, nothing is picked yet. */
      selectedId?: string | null;
      emptyMessage?: string;
      /** The 13/18 Meta line under the title, such as which currency the list keeps to. */
      note?: string;
      /** Adds a first row that resolves to `walletId: null`. */
      noneLabel?: string;
      /** The icon in the none row's bubble; without it the row has no bubble. */
      noneIcon?: IconSymbolName;
      /** Tints this row Mint and adds "Suggested" to its balance. */
      suggestedId?: string | null;
    };
    result: { walletId: string | null };
  };
  /** Several wallets, applied together. An empty list means every wallet. */
  wallets: {
    request: {
      title: string;
      wallets: WalletOption[];
      selectedIds: readonly string[];
    };
    result: { walletIds: string[] };
  };
  /** `markMain: false` names no main currency, for the guide's first wallet, which picks it. */
  currency: { request: { selected: string; markMain?: boolean }; result: string };
  walletType: { request: { selected: WalletKind }; result: WalletKind };
  transactionType: { request: { selected: TransactionType | null }; result: TransactionType };
  /** A short list of plain choices ticked together, such as the Debts filters. An empty list means every choice. */
  choices: {
    request: {
      title: string;
      options: { id: string; label: string; meta?: string; icon: IconSymbolName }[];
      selectedIds: readonly string[];
    };
    result: { ids: string[] };
  };
  /** Activity's Type filter. */
  activityKind: { request: { selected: ActivityKind }; result: ActivityKind };
  notificationApp: {
    request: {
      selected: string | null;
      selectedLabel?: string | null;
      /** The wallet being linked: with nothing linked yet, the app its name names is picked. */
      walletId?: string | null;
    };
    result: { app: NotificationApp | null };
  };
  /** Dates are local `YYYY-MM-DD`. */
  date: { request: { selected: string }; result: string };
  chooser: { request: object; result: CaptureChoice };
  /**
   * Activity's dates. Resolves to the dates, null for all time. `editing` asks the caller to
   * pick one end and open the sheet again, for a platform whose date picker is itself a sheet.
   */
  activityRange: {
    /** `allTime` is the days All time covers, what From and To show while no dates are set. */
    request: { range: ActivityRange | null; allTime: ActivityRange };
    result:
      | { range: ActivityRange | null }
      | { editing: keyof ActivityRange; draft: ActivityRange };
  };
  /** People from past debts; resolves to the picked name. */
  person: {
    request: { title: string; people: string[]; selected: string };
    result: string;
  };
  /**
   * A new entry's place: a map with a fixed centre pin and the shops Google draws, the user's
   * own places (`past`) near it, and search over those, Google, then the device geocoder.
   * `start` is where the map opens.
   */
  place: {
    request: { start: TransactionLocationSnapshot | null; past: PastPlaceInput };
    result: PlacePick;
  };
  /** A wallet's real balance, typed in its own currency; resolves to the new balance. */
  balance: {
    request: { currency: string; balanceMinor: MinorAmount };
    result: MinorAmount;
  };
  /** "Let Moni read alerts?": the disclosure before Android's notification access page. */
  notificationAccess: { request: object; result: true };
  /** "Where you pay": the disclosure before Android's background location request. */
  backgroundLocation: { request: { route: LocationRoute }; result: true };
  /** Why a phone setting matters and the taps that change it, before Settings opens. */
  settingsGuide: { request: { guide: SettingsGuide }; result: true };
  /** What a permission is for, before Android's prompt (`askForPermission`). `blocked`: only Settings can turn it on. */
  permission: { request: { permission: PermissionKind; blocked: boolean }; result: true };
  /** A compact grid of months, years or days, a page at a time; resolves to the picked cell's id. */
  gridPicker: {
    request: { title: string; layout: GridLayout; selected: string | null; startPage: number };
    result: string;
  };
  /**
   * Profile's Delete your account. `onDeleted` runs once the account is gone, even when the sheet
   * was dismissed or replaced while the deletion was out.
   */
  deleteAccount: { request: { userId: string | null; onDeleted: () => Promise<void> }; result: true };
  /** Report a problem, or Report this answer on a Moni chat answer. Resolves once the report is sent. */
  report: { request: { subject: ReportSubject }; result: true };
  /** A title, one short line and a few ways to go on (Split's two ways, how to add a receipt); resolves to the way's id. */
  ways: {
    request: {
      title: string;
      message?: string;
      ways: { id: string; label: string; icon: IconSymbolName | 'moni' }[];
    };
    result: string;
  };
  /** Appearance over Home: theme, background and dark mode, each applied as it is picked. */
  appearance: { request: object; result: true };
  confirm: {
    request: {
      title: string;
      message?: string;
      confirmLabel: string;
      cancelLabel?: string;
      destructive?: boolean;
    };
    result: true;
  };
};

export type SheetKind = keyof Sheets;
export type SheetRequest = {
  [K in SheetKind]: { kind: K } & Sheets[K]['request'];
}[SheetKind];
export type SheetRequestOf<K extends SheetKind> = Extract<SheetRequest, { kind: K }>;
export type SheetResult<K extends SheetKind> = Sheets[K]['result'];

/** The one open sheet. `kind` sits at the top so narrowing it narrows `settle` too. */
export type OpenSheet = {
  [K in SheetKind]: {
    id: number;
    kind: K;
    request: SheetRequestOf<K>;
    settle: (result: SheetResult<K> | null) => void;
  };
}[SheetKind];

let current: OpenSheet | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function close(id: number) {
  if (current?.id !== id) return false;
  current = null;
  // A sheet's own search field still has the keyboard: Android hands it to the page's first field as
  // the sheet goes, where it hides the page's main button and eats the next tap.
  Keyboard.dismiss();
  emit();
  return true;
}

/**
 * Opens a sheet and resolves with the user's pick, or `null` when the sheet
 * is dismissed or replaced by another `openSheet`.
 */
export function openSheet<R extends SheetRequest>(
  request: R,
): Promise<SheetResult<R['kind']> | null> {
  // A focused field keeps the keyboard up, because pages use keyboardShouldPersistTaps="handled"
  // so the tap still opens the sheet. Dismiss here so the drawer never shares the screen with it.
  Keyboard.dismiss();
  dismissSheet();
  const id = nextId++;
  return new Promise((resolve) => {
    current = {
      id,
      kind: request.kind,
      request,
      settle: (result: SheetResult<R['kind']> | null) => {
        if (close(id)) resolve(result);
      },
    } as OpenSheet;
    emit();
  });
}

export function dismissSheet() {
  current?.settle(null);
}

export function getOpenSheet() {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOpenSheet() {
  return useSyncExternalStore(subscribe, getOpenSheet, getOpenSheet);
}
