/**
 * Writes every file generated from packages/design/src. With --check, writes nothing and exits 1
 * when a committed file differs from a fresh run (CI runs `pnpm --filter moni lint:tokens`).
 * Run: pnpm --filter @repo/design gen
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { categoryGlyphs, type DuotoneGlyph } from '../src/category-glyphs.ts';
import { categoryGlyphsTs, iconNamesTs, mobileGlobalCss, mobileThemeTokensTs, webTokensCss } from '../src/emit.ts';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const MDI = join(REPO, 'apps/mobile/node_modules/@react-native-vector-icons/material-design-icons');
const PHOSPHOR = join(REPO, 'packages/design/node_modules/@phosphor-icons/core');
const ICON_SOURCES = [
  'apps/mobile/app',
  'apps/mobile/components',
  'apps/mobile/lib',
  'packages/types/src',
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function iconNames() {
  const glyphs = JSON.parse(readFileSync(join(MDI, 'glyphmaps/MaterialDesignIcons.json'), 'utf8'));
  const names = new Set<string>();
  for (const file of ICON_SOURCES.flatMap((dir) => sourceFiles(join(REPO, dir)))) {
    for (const [, name] of readFileSync(file, 'utf8').matchAll(
      /['"]([a-z0-9]+(?:-[a-z0-9]+)*)['"]/g,
    )) {
      if (Object.hasOwn(glyphs, name!)) names.add(name!);
    }
  }
  const pkg = JSON.parse(readFileSync(join(MDI, 'package.json'), 'utf8'));
  const version = pkg.devDependencies?.['@mdi/font'];
  if (typeof version !== 'string')
    throw new Error(`${MDI}/package.json names no @mdi/font version`);
  return iconNamesTs([...names].sort(), version);
}

/** The two paths of one duotone icon. Fails on a file that isn't exactly a 0.2 tone under a line. */
function duotone(icon: string): DuotoneGlyph {
  const svg = readFileSync(join(PHOSPHOR, `assets/duotone/${icon}-duotone.svg`), 'utf8');
  const match =
    /^<svg [^>]*viewBox="0 0 256 256"[^>]*><path d="([^"]+)" opacity="0\.2"\/><path d="([^"]+)"\/><\/svg>$/.exec(
      svg.trim(),
    );
  if (!match) throw new Error(`${icon}-duotone.svg is not a tone path under a line path`);
  return { tone: match[1]!, line: match[2]! };
}

function categoryGlyphPaths() {
  const { version } = JSON.parse(readFileSync(join(PHOSPHOR, 'package.json'), 'utf8'));
  return categoryGlyphsTs(
    Object.entries(categoryGlyphs).map(([name, icon]) => [name, duotone(icon)] as const),
    version,
    readFileSync(join(PHOSPHOR, 'LICENSE'), 'utf8'),
  );
}

const outputs: Record<string, string> = {
  'apps/mobile/global.css': mobileGlobalCss(),
  'apps/mobile/constants/theme-tokens.generated.ts': mobileThemeTokensTs(),
  'packages/design/tokens.css': webTokensCss(),
  'packages/design/src/category-glyphs.generated.ts': categoryGlyphPaths(),
  'packages/design/src/icons.generated.ts': iconNames(),
};

const read = (path: string) => {
  try {
    return readFileSync(join(REPO, path), 'utf8');
  } catch {
    return '';
  }
};

if (process.argv.includes('--check')) {
  const stale = Object.keys(outputs).filter((path) => read(path) !== outputs[path]);
  if (stale.length > 0) {
    console.error(
      `stale: ${stale.join(', ')}\nEdit packages/design/src, then run: pnpm --filter @repo/design gen`,
    );
    process.exit(1);
  }
  console.log(`${Object.keys(outputs).length} generated files match packages/design/src`);
} else {
  for (const [path, text] of Object.entries(outputs)) writeFileSync(join(REPO, path), text);
  console.log(`wrote ${Object.keys(outputs).join(', ')}`);
}
