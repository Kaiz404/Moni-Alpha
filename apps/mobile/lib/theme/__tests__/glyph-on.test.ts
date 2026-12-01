import { glyphOn, mixHex } from '../glyph-on';

describe('glyphOn', () => {
  it('puts a light glyph on dark fills', () => {
    expect(glyphOn('#236B47')).toBe('#F6F3ED');
    expect(glyphOn('#17181A')).toBe('#F6F3ED');
  });

  it('keeps the near-black glyph on light and mid fills', () => {
    expect(glyphOn('#FFFFFF')).toBe('#17181A');
    expect(glyphOn('#F6F3ED')).toBe('#17181A');
    expect(glyphOn('#F4A582')).toBe('#17181A');
  });
});

describe('mixHex', () => {
  it('moves a colour part of the way to another', () => {
    expect(mixHex('#f7cf3a', '#17181a', 0.3)).toBe('#b49830');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#236B47', '#236B47', 0.7)).toBe('#236b47');
  });
});
