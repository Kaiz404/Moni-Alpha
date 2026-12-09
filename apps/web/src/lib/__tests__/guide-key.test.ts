import { describe, expect, it } from 'vitest';
import { pressesGuideBar, type GuideKeyPress } from '@/lib/onboarding/guide-key';

const onPage: GuideKeyPress = { key: 'Enter', ctrl: true, meta: false, alt: false, typing: false, dialogOpen: false, overlay: 'none', pane: null };

describe("the guide bar's Ctrl Enter", () => {
  it('presses the button from the page, with Ctrl or Cmd', () => {
    expect(pressesGuideBar(onPage)).toBe(true);
    expect(pressesGuideBar({ ...onPage, ctrl: false, meta: true })).toBe(true);
  });

  it('does nothing under an open dialog, an overlay or Add', () => {
    expect(pressesGuideBar({ ...onPage, dialogOpen: true })).toBe(false);
    expect(pressesGuideBar({ ...onPage, overlay: 'palette' })).toBe(false);
    expect(pressesGuideBar({ ...onPage, pane: 'add' })).toBe(false);
  });

  it('does nothing from a field, on a plain Enter or with Alt', () => {
    expect(pressesGuideBar({ ...onPage, typing: true })).toBe(false);
    expect(pressesGuideBar({ ...onPage, ctrl: false })).toBe(false);
    expect(pressesGuideBar({ ...onPage, alt: true })).toBe(false);
  });
});
