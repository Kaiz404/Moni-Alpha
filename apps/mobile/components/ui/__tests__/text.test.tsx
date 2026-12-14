import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { FieldValue, Text, textFonts } from '@/components/ui/text';

describe('Text', () => {
  it('sets family, size, line height and tracking from the variant', async () => {
    await render(<Text variant="screenTitle">Budget</Text>);

    expect(
      StyleSheet.flatten(screen.getByText('Budget').props.style),
    ).toEqual({
      fontFamily: 'FunnelDisplay_700Bold',
      fontSize: 28,
      lineHeight: 32,
      letterSpacing: -0.56,
    });
  });

  it('writes caps in the text itself, so a Turkish phone cannot dot the I', async () => {
    await render(<Text variant="caps">Spent in {'Aiman'} owes</Text>);

    expect(screen.getByText('SPENT IN AIMAN OWES')).toBeTruthy();
    expect(
      StyleSheet.flatten(
        screen.getByText('SPENT IN AIMAN OWES').props.style,
      ).textTransform,
    ).toBeUndefined();
  });

  it('keeps body text untracked', async () => {
    await render(<Text variant="rowTitle">GRAB*FOOD</Text>);

    expect(
      StyleSheet.flatten(screen.getByText('GRAB*FOOD').props.style)
        .letterSpacing,
    ).toBeUndefined();
  });

  it('defaults to Regular, keeps a named weight, and lets nested text inherit', async () => {
    await render(
      <Text className="text-muted">
        Spent <Text className="font-display-bold">RM42</Text>{' '}
        <Text>today</Text>
      </Text>,
    );

    expect(screen.getByText(/^Spent/).props.className).toBe(
      'font-display text-muted',
    );
    expect(screen.getByText('RM42').props.className).toBe(
      'font-display-bold',
    );
    expect(screen.getByText('today').props.className).toBeUndefined();
  });

  it('loads a font file for every family global.css names', () => {
    const css = readFileSync(
      join(__dirname, '../../../global.css'),
      'utf8',
    );
    const families = [
      ...css.matchAll(/--font-display[\w-]*:\s*(\w+);/g),
    ].map((m) => m[1]);

    expect(families).not.toEqual([]);
    expect(Object.keys(textFonts)).toEqual(families);
  });

  it("wraps a field's value between words and never hyphenates one", async () => {
    await render(<FieldValue>Food & Dining</FieldValue>);

    expect(screen.getByText('Food & Dining').props).toMatchObject({
      numberOfLines: 2,
      android_hyphenationFrequency: 'none',
    });
  });

  it("keeps a field's lone long word on one line at its own size", async () => {
    await render(<FieldValue>Transportation</FieldValue>);

    const props = screen.getByText('Transportation').props;
    expect(props).toMatchObject({
      numberOfLines: 1,
      android_hyphenationFrequency: 'none',
    });
    expect(props.adjustsFontSizeToFit).toBeUndefined();
    expect(props.minimumFontScale).toBeUndefined();
  });
});
