'use client';

import { backgrounds, themeIds, themes, type BackgroundId, type ThemeId } from '@repo/design';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { Radio, RadioGroup } from '@ui-sdk/react/radio';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control';
import type { CSSProperties } from 'react';
import { FieldTile } from '@/components/home/home-field';
import { Icon } from '@/components/icon';
import { Glyph } from '@/components/ledger/glyph';
import { useExit } from '@/components/shell/overlays';
import { useShellApi } from '@/components/shell/shell-context';
import { setFieldBackground, setFieldTheme, useCustomise } from '@/components/use-customise';
import { useTheme } from '@/components/use-theme';
import { MOVING_BACKGROUNDS, STILL_BACKGROUNDS } from '@/lib/customise';
import type { ThemePref } from '@/lib/theme';
import './appearance-panel.css';

const MODES: { pref: ThemePref; label: string }[] = [
  { pref: 'system', label: 'System' },
  { pref: 'light', label: 'Light' },
  { pref: 'dark', label: 'Dark' },
];

/** A theme as a small Home: its field over the page's ground, its key as a dot. */
function ThemeOrb({ id, mode }: { id: ThemeId; mode: 'light' | 'dark' }) {
  const colors = themes[id][mode];
  return (
    <span className="theme-orb" style={{ '--orb-top': colors.fieldTop, '--orb-bottom': colors.fieldBottom, '--orb-key': colors.key } as CSSProperties}>
      <span className="theme-orb-key" />
    </span>
  );
}

function BackgroundGrid({ label, ids, value }: { label: string; ids: readonly BackgroundId[]; value: BackgroundId }) {
  return (
    <section className="appearance-section">
      <h3 className="caps" id={`appearance-${label.toLowerCase()}`}>
        {label}
      </h3>
      <RadioGroup
        aria-labelledby={`appearance-${label.toLowerCase()}`}
        className="appearance-grid appearance-backgrounds"
        value={ids.includes(value) ? value : null}
        onValueChange={(next) => next && setFieldBackground(next as BackgroundId)}
      >
        {ids.map((id) => (
          <Radio key={id} value={id} aria-label={backgrounds[id].moving ? `${backgrounds[id].name}, moving` : backgrounds[id].name} className="appearance-option press">
            <span className="background-tile">
              <FieldTile background={id} size={56} />
              {backgrounds[id].moving && (
                <span className="background-moving">
                  <Glyph name="play" size={11} />
                </span>
              )}
            </span>
            <span className="appearance-name">{backgrounds[id].name}</span>
          </Radio>
        ))}
      </RadioGroup>
    </section>
  );
}

/**
 * Appearance (canvas CU-Web, Web3): a side panel over the live page, so Home's field changes as you pick.
 * Light or dark, the theme and the background; nothing here touches categories, sheets or cards.
 * Non-modal: the page stays in view and usable, and Esc, Close or Done put it away.
 */
export function AppearancePanel() {
  const { run } = useShellApi();
  const exit = useExit(() => run({ kind: 'close' }));
  const { pref, resolved, setTheme } = useTheme();
  const { theme, background } = useCustomise();

  return (
    <Dialog {...exit} modal={false}>
      <DialogContent className="appearance-panel motion-panel" aria-describedby={undefined} onKeyDown={(event) => event.stopPropagation()}>
        <header className="appearance-head">
          <DialogTitle className="appearance-title">Appearance</DialogTitle>
          <DialogClose className="pane-close press" aria-label="Close">
            <Icon name="close" size={20} />
            <span className="kbd">Esc</span>
          </DialogClose>
        </header>
        <div className="appearance-body">
          <SegmentedControl
            aria-label="Mode"
            className="appearance-modes"
            value={pref}
            onValueChange={(next, details) => {
              if (!next) return;
              const box = details.event?.target instanceof HTMLElement ? details.event.target.getBoundingClientRect() : null;
              setTheme(next as ThemePref, box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined);
            }}
          >
            <SegmentedControlIndicator className="appearance-mode-indicator" />
            {MODES.map((mode) => (
              <SegmentedControlItem key={mode.pref} value={mode.pref} className="appearance-mode press">
                {mode.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <section className="appearance-section">
            <h3 className="caps" id="appearance-theme">
              Theme
            </h3>
            <RadioGroup aria-labelledby="appearance-theme" className="appearance-grid appearance-themes" value={theme} onValueChange={(next) => next && setFieldTheme(next as ThemeId)}>
              {themeIds.map((id) => (
                <Radio key={id} value={id} aria-label={themes[id].name} className="appearance-option press">
                  <span className="theme-orb-wrap">
                    <ThemeOrb id={id} mode={resolved} />
                    {id === theme && (
                      <span className="theme-orb-check">
                        <Glyph name="check" size={14} />
                      </span>
                    )}
                  </span>
                  <span className="appearance-name">{themes[id].name}</span>
                </Radio>
              ))}
            </RadioGroup>
          </section>
          <BackgroundGrid label="Still" ids={STILL_BACKGROUNDS} value={background} />
          <BackgroundGrid label="Moving" ids={MOVING_BACKGROUNDS} value={background} />
        </div>
        <footer className="appearance-foot">
          <DialogClose className="btn btn-ink press appearance-done">Done</DialogClose>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
