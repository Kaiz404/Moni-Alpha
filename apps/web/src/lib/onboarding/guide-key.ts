import type { Pane } from '@/components/shell/shell-context';
import type { Overlay } from '@/components/shell/shell-store';

/** A key press as the guide bar sees it, with what is open over the page. */
export type GuideKeyPress = {
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  /** The focus is in a field. */
  typing: boolean;
  /** A dialog or popover is open, the focus in it or not. */
  dialogOpen: boolean;
  overlay: Overlay;
  pane: Pane;
};

/**
 * Ctrl Enter presses the guide bar's button from anywhere on the page itself: never from a field, and
 * never while a dialog, an overlay or Add is open, where the key belongs to what is on top.
 */
export function pressesGuideBar(press: GuideKeyPress): boolean {
  return (
    press.key === 'Enter' &&
    (press.ctrl || press.meta) &&
    !press.alt &&
    !press.typing &&
    !press.dialogOpen &&
    press.overlay === 'none' &&
    press.pane !== 'add'
  );
}
