import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { renderHook } from '@testing-library/react-native';
import { createElement, type ReactNode } from 'react';
import { useCSSVariable } from 'uniwind';

import {
  darkThemeTokens,
  lightThemeTokens,
  themeTokenNames,
} from '@/constants/theme-tokens.generated';
import {
  ThemeTokensContext,
  useResolvedThemeTokens,
  useThemeTokens,
} from '@/hooks/use-theme-tokens';

jest.mock('uniwind', () => ({ useCSSVariable: jest.fn() }));

const mockedUseCSSVariable = jest.mocked(useCSSVariable);

const globalCss = readFileSync(join(__dirname, '../../../global.css'), 'utf8');

/** Every `--color-*` a global.css variant block declares, by token name. */
function variantColors(variant: 'light' | 'dark'): Record<string, string> {
  const start = globalCss.indexOf(`@variant ${variant} {`);
  const block = globalCss.slice(start, globalCss.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

function leafValues(value: unknown): unknown[] {
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(leafValues);
  }
  return [value];
}

const resolvedWith = async (values: (string | undefined)[]) => {
  mockedUseCSSVariable.mockReturnValue(values);
  return (await renderHook(() => useResolvedThemeTokens())).result.current;
};

describe('generated theme tokens', () => {
  it('hold what global.css declares for every token, in light and dark', () => {
    const pick = (tokens: Record<string, string>) =>
      Object.fromEntries(themeTokenNames.map((name) => [name, tokens[name]]));
    expect(pick(lightThemeTokens)).toEqual(pick(variantColors('light')));
    expect(pick(darkThemeTokens)).toEqual(pick(variantColors('dark')));
  });
});

describe('useResolvedThemeTokens', () => {
  it('reads a different generated token for every key', async () => {
    const names = themeTokenNames.map((name) => `--color-${name}`);
    mockedUseCSSVariable.mockReturnValue(names);
    const { result } = await renderHook(() => useResolvedThemeTokens());
    const leaves = leafValues(result.current);

    expect(new Set(leaves).size).toBe(leaves.length);
    expect(leaves.filter((value) => !names.includes(value as string))).toEqual([]);
  });

  it('falls back to the light values when Uniwind resolves nothing', async () => {
    const light = await resolvedWith(themeTokenNames.map((name) => lightThemeTokens[name]));

    expect(await resolvedWith(themeTokenNames.map(() => undefined))).toEqual(light);
  });

  it('returns the resolved dark values when Uniwind resolves them', async () => {
    const result = await resolvedWith(themeTokenNames.map((name) => darkThemeTokens[name]));

    expect(result.canvas).toBe(darkThemeTokens.canvas);
    expect(result.moniCard).toBe(darkThemeTokens['moni-card']);
    expect(result.states.pending).toBe(darkThemeTokens['state-pending']);
    expect(result.canvas).not.toBe(lightThemeTokens.canvas);
  });
});

describe('useThemeTokens', () => {
  it('reads the colours the root resolved, without its own Uniwind subscription', async () => {
    mockedUseCSSVariable.mockClear();
    mockedUseCSSVariable.mockReturnValue(themeTokenNames.map((name) => darkThemeTokens[name]));
    const root = await (await renderHook(() => useResolvedThemeTokens())).result.current;
    mockedUseCSSVariable.mockClear();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(ThemeTokensContext, { value: root }, children);
    const { result } = await renderHook(() => useThemeTokens(), { wrapper });

    expect(result.current.canvas).toBe(darkThemeTokens.canvas);
    expect(result.current).toBe(root);
    expect(mockedUseCSSVariable).not.toHaveBeenCalled();
  });

  it('gives the light values outside the root provider', async () => {
    const { result } = await renderHook(() => useThemeTokens());

    expect(result.current.canvas).toBe(lightThemeTokens.canvas);
    expect(result.current.foreground).toBe(lightThemeTokens.foreground);
  });

  it('keeps the same object across renders while the theme holds', async () => {
    const values = themeTokenNames.map((name) => darkThemeTokens[name]);
    mockedUseCSSVariable.mockReturnValue(values);
    const { result, rerender } = await renderHook(() => useResolvedThemeTokens());
    const before = result.current;
    await rerender({});

    expect(result.current).toBe(before);
  });
});
