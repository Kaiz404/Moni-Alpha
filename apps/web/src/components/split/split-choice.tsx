'use client';

import { Cat } from '@/components/brand';
import { askMoniAbout } from '@/components/chat/ask-moni-about';
import { Floating } from '@/components/controls/floating';
import { Glyph } from '@/components/ledger/glyph';
import { openSplit } from './open-split';

/**
 * S02 as a popover beside its Split button: "Split RM186.40", one line, then Tell Moni who had what (Moni chat
 * with the bills attached) or Split it yourself (the split view in the side panel).
 */
export function SplitChoice({
  anchor,
  billIds,
  title,
  side = 'bottom',
  onPicked,
  onClose,
}: {
  anchor: { readonly current: HTMLElement | null };
  billIds: string[];
  title: string;
  side?: 'top' | 'bottom';
  onPicked?: () => void;
  onClose: () => void;
}) {
  const pick = (run: () => void) => {
    onClose();
    onPicked?.();
    run();
  };
  return (
    <Floating anchor={anchor} role="menu" label={title} side={side} className="split-pop split-choice" onClose={onClose}>
      <h3 className="split-pop-title">{title}</h3>
      <p className="meta split-choice-line">Moni keeps your share and records who owes you.</p>
      <button type="button" role="menuitem" className="popover-row" onClick={() => pick(() => askMoniAbout(billIds))}>
        <Cat size={34} ground="deep" tile id="split-choice-moni" />
        <span className="popover-row-text">Tell Moni who had what</span>
        <Glyph name="chevron-right" size={18} />
      </button>
      <button type="button" role="menuitem" className="popover-row" onClick={() => pick(() => openSplit(billIds))}>
        <span className="split-choice-self" aria-hidden="true">
          <Glyph name="account-multiple-outline" size={18} />
        </span>
        <span className="popover-row-text">Split it yourself</span>
        <Glyph name="chevron-right" size={18} />
      </button>
    </Floating>
  );
}
