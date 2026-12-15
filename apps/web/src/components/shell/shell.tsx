'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '@/components/use-theme';
import { INITIAL_KEY_STATE, keyStep, type KeyState } from '@/lib/keys';
import { formChanged } from '@repo/core';
import { EMPTY_ADD_FORM } from '@/lib/add-entry';
import { useDiscardGuard } from '@/components/use-discard-guard';
import { navItem } from '@/lib/nav';
import { CommandPalette } from './command-palette';
import { Rail, Sidebar, TabBar } from './nav-bars';
import { AccountMenu, ShortcutsDialog, Toaster } from './overlays';
import { ChatPane } from '@/components/chat/chat-pane';
import { AppearancePanel } from '@/components/appearance/appearance-panel';
import { useLeaveWarning, useReconnectToast } from '@/components/states/connection';
import { AddPane } from './panes';
import { setNavFolded } from './use-layout';
import { LAYOUT_QUERIES, NAV_FOLDED_ATTR } from '@/lib/layout';
import { ShellContext, type Pane, type ShellAction, type ShellApi, type ShellUser } from './shell-context';
import { SessionDialog } from '@/components/states/session-dialog';
import { SplitRoute } from '@/components/split/split-route';
import { GuideHost } from '@/components/onboarding/guide-bar';
import type { GuideSeed } from '@/lib/onboarding/guide-start';
import { LedgerProvider } from '@/lib/ledger/use-ledger';
import { moniStore } from '@/lib/moni-store';
import { getShell, isSigningOut, setShell, showToast, signOut, undoToast, useShell } from './shell-store';
import { isTyping } from '@/lib/dom';

function parsePane(value: string | null): Pane {
  return value === 'chat' || value === 'add' ? value : null;
}

/**
 * The app shell: one tree for every layout. The sidebar, rail and tab bar are all rendered and CSS shows
 * the one the viewport picks, so crossing a breakpoint never remounts the page or a half-typed field.
 * The route and `?pane=` say where you are; the shell store holds drafts and the open overlay.
 */
export function Shell({ user, guide, children }: { user: ShellUser; guide: GuideSeed; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pane = parsePane(searchParams.get('pane'));
  const { overlay, chatFocus, addForm } = useShell();
  const { pref, setTheme } = useTheme();
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const keys = useRef<KeyState>(INITIAL_KEY_STATE);
  useReconnectToast();
  useLeaveWarning();
  const returnFocus = useRef<HTMLElement | null>(null);

  const setPane = useCallback(
    (next: Pane) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next) params.set('pane', next);
      else params.delete('pane');
      const query = params.toString();
      router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Closing Add, however it closes, starts the next Add on the chooser with nothing typed.
  const lastPane = useRef(pane);
  const [addOpened, setAddOpened] = useState(EMPTY_ADD_FORM);
  useEffect(() => {
    if (lastPane.current === 'add' && pane !== 'add') setShell({ addMode: 'choose', addDraft: '', addForm: EMPTY_ADD_FORM });
    if (lastPane.current !== 'add' && pane === 'add') setAddOpened(getShell().addForm);
    lastPane.current = pane;
  }, [pane]);
  // Type it, typed in or read by Moni and not added yet, asks before Add closes (#264).
  const leaveAdd = useDiscardGuard(pane === 'add' && formChanged(addOpened, addForm), () => setPane(null));
  const leaveRef = useRef(leaveAdd.ask);
  leaveRef.current = leaveAdd.ask;
  const leavePane = useCallback((then: () => void = () => setPane(null)) => (pane === 'add' ? leaveRef.current(then) : then()), [pane, setPane]);

  // `askMoniAbout` asks for Moni chat from anywhere; the pane takes the focus once it is open.
  useEffect(() => {
    if (chatFocus && pane !== 'chat') setPane('chat');
  }, [chatFocus, pane, setPane]);

  const hrefWithPane = useCallback((href: string) => (pane === 'chat' ? `${href}?pane=chat` : href), [pane]);

  const openOverlay = useCallback((next: 'palette' | 'shortcuts' | 'account' | 'appearance') => {
    if (document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    setShell({ overlay: next });
  }, []);

  const closeOverlay = useCallback(() => {
    setShell({ overlay: 'none' });
    returnFocus.current?.focus();
    returnFocus.current = null;
  }, []);

  const run = useCallback(
    (action: ShellAction, origin?: HTMLElement | null) => {
      switch (action.kind) {
        case 'palette':
          return overlay === 'palette' ? closeOverlay() : openOverlay('palette');
        case 'shortcuts':
          return openOverlay('shortcuts');
        case 'account':
          setAnchor(origin?.getBoundingClientRect() ?? null);
          return overlay === 'account' ? closeOverlay() : openOverlay('account');
        case 'close':
          if (overlay === 'session') return;
          if (overlay !== 'none') return closeOverlay();
          if (pane) return leavePane();
          return;
        case 'closePane':
          return action.saved ? setPane(null) : leavePane();
        case 'ask':
          setShell({ overlay: 'none' });
          return leavePane(() => setPane(pane === 'chat' && overlay !== 'palette' ? null : 'chat'));
        case 'add': {
          const mode = 'mode' in action && action.mode ? action.mode : pane === 'add' ? getShell().addMode : 'choose';
          setShell({
            overlay: 'none',
            addMode: mode,
            ...('walletId' in action && action.walletId ? { addForm: { ...getShell().addForm, walletId: action.walletId } } : {}),
          });
          return setPane('add');
        }
        case 'go': {
          setShell({ overlay: 'none' });
          const href = navItem(action.to).href;
          // Review is a drawer that Moni chat would cover, so going there leaves chat.
          return leavePane(() => router.push(pane === 'chat' && !href.includes('?') ? `${href}?pane=chat` : href));
        }
        case 'theme': {
          setShell({ overlay: 'none' });
          const before = pref;
          setTheme(action.theme);
          return showToast({
            text: action.theme === 'dark' ? 'Dark mode on' : 'Light mode on',
            tone: 'done',
            undo: () => setTheme(before),
          });
        }
        case 'appearance':
          // Appearance recolours Home's field, so it opens over Home where the change shows.
          if (pathname !== '/home') router.push(hrefWithPane('/home'));
          return openOverlay('appearance');
        case 'fold':
          setShell({ overlay: 'none' });
          if (!window.matchMedia(LAYOUT_QUERIES.sidebar).matches) return;
          return setNavFolded(!document.documentElement.hasAttribute(NAV_FOLDED_ATTR));
        case 'undo':
          undoToast();
          return;
        case 'signOut':
          void signOut().then(() => {
            router.replace('/login');
            router.refresh();
          });
          return;
      }
    },
    [closeOverlay, hrefWithPane, leavePane, openOverlay, overlay, pane, pathname, pref, router, setPane, setTheme],
  );

  // A session that ends without Sign out (it expired, or another tab signed out) asks to sign in again over the page.
  useEffect(() => {
    const { data } = moniStore().supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !isSigningOut()) setShell({ overlay: 'session' });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // The 404 page's Search MoniCat lands on /home?palette=open: open the command bar and drop the parameter.
  useEffect(() => {
    if (searchParams.get('palette') !== 'open') return;
    openOverlay('palette');
    const params = new URLSearchParams(searchParams.toString());
    params.delete('palette');
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
  }, [openOverlay, pathname, router, searchParams]);

  useEffect(() => {
    // The keys work from here on; the verify script waits for this before pressing any.
    document.documentElement.dataset.shellReady = 'true';
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const step = keyStep(keys.current, {
        key: event.key,
        ctrl: event.ctrlKey,
        meta: event.metaKey,
        alt: event.altKey,
        typing: isTyping(event.target),
      });
      keys.current = step.state;
      if (!step.action) return;
      if (step.action.kind === 'close' && overlay === 'none' && !pane) return;
      event.preventDefault();
      run(step.action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlay, pane, run]);

  const api: ShellApi = useMemo(() => ({ user, pane, run, hrefWithPane, guide }), [user, pane, run, hrefWithPane, guide]);

  return (
    <ShellContext.Provider value={api}>
      <LedgerProvider>
        <div className="shell" data-pane={pane ?? undefined}>
          <Sidebar />
          <Rail />
          <main className="shell-main">
            <div key={pathname.split('/')[1]} className="page-enter">
              {children}
            </div>
          </main>
          <TabBar />
          <GuideHost />
          {pane === 'chat' && <ChatPane />}
          {pane === 'add' && (
            <>
              <div className="scrim scrim-pane" data-only="sidebar rail rail-one-column" onMouseDown={() => leavePane()} />
              <AddPane />
            </>
          )}
          {pane === 'chat' && (
            <div className="scrim scrim-pane" data-only="rail-one-column" onMouseDown={() => setPane(null)} />
          )}
          {overlay === 'palette' && <CommandPalette />}
          {overlay === 'shortcuts' && <ShortcutsDialog />}
          {overlay === 'account' && <AccountMenu anchor={anchor} />}
          {overlay === 'session' && <SessionDialog />}
          <SplitRoute />
          {overlay === 'appearance' && <AppearancePanel />}
          {leaveAdd.dialog}
          <Toaster />
        </div>
      </LedgerProvider>
    </ShellContext.Provider>
  );
}
