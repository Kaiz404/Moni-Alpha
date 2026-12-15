// First: the harness sets the fake fetch and the native-module mocks before the app loads.
import { mount, settle } from './support/route-harness';

import { act, screen } from 'expo-router/testing-library';

import { blockId, BONE_ID } from '@/components/ui/skeleton';

/**
 * Each screen with a skeleton, the REST tables its first pull waits on, and the named blocks its skeleton
 * draws, top to bottom with repeats folded. The loaded screen must open with the same blocks.
 */
const HOME = ['hero', 'hero-legend', 'net-worth', 'wallet-strip', 'recent-head', 'transaction-row'];

const SCREENS: { name: string; route: string; hold: RegExp; blocks: string[]; noRows?: RegExp; kept?: number }[] = [
  {
    name: 'Home',
    route: '/',
    hold: /\/rest\/v1\/(wallets|transactions|debt_activities)\b/,
    blocks: HOME,
  },
  {
    // Nothing spent in the period: the hero is one empty ring with no ranked rows, and Recent is empty.
    name: 'Home with nothing spent',
    route: '/',
    hold: /\/rest\/v1\/(wallets|transactions|debt_activities)\b/,
    noRows: /\/rest\/v1\/(transactions|debt_activities)\b/,
    blocks: HOME,
    kept: 4,
  },
  {
    name: 'Activity',
    route: '/activity',
    hold: /\/rest\/v1\/(wallets|transactions|debt_activities)\b/,
    blocks: ['day-header', 'transaction-row'],
  },
  {
    name: 'Where you spend',
    route: '/map',
    hold: /\/rest\/v1\/(transactions|debt_activities)\b/,
    blocks: ['map-chips', 'place-card', 'top-places-head', 'place-row'],
  },
];

/** The classes that set a box's height or its vertical place; Jest lays nothing out, so these stand in for the box. */
const VERTICAL = /^-?(h|min-h|max-h|p|py|pt|pb|m|my|mt|mb)-/;

type Node = {
  type?: string;
  props?: { nativeID?: string; className?: string; activityState?: number };
  children?: (Node | string)[] | null;
};

/** The screens the user sees: the top of each stack and the focused tab, not the pages under them. */
function shown(node: Node): (Node | string)[] {
  const children = node.children ?? [];
  if (node.type === 'RNSScreenStack') return children.filter((child) => typeof child !== 'string' && child.type === 'RNSScreen').slice(-1);
  if (node.type === 'RNSScreenContainer') return children.filter((child) => typeof child !== 'string' && child.props?.activityState === 2);
  return children;
}

type Read = {
  /** Each named block in document order, with its vertical classes. */
  blocks: { name: string; box: string }[];
  /** Bones outside every named block: grey nobody pairs with the loaded screen. */
  strays: number;
};

const PREFIX = blockId('');

function read(): Read {
  const out: Read = { blocks: [], strays: 0 };
  const walk = (node: Node | Node[] | string | null, inBlock: boolean) => {
    if (Array.isArray(node)) return node.forEach((child) => walk(child, inBlock));
    if (!node || typeof node === 'string') return;
    const id = node.props?.nativeID;
    const named = id?.startsWith(PREFIX) ?? false;
    if (named) {
      const box = (node.props?.className ?? '')
        .split(/\s+/)
        .filter((name) => VERTICAL.test(name))
        .sort()
        .join(' ');
      out.blocks.push({ name: id!.slice(PREFIX.length), box });
    } else if (id === BONE_ID && !inBlock) out.strays += 1;
    shown(node).forEach((child) => walk(child, inBlock || named));
  };
  walk(screen.toJSON() as Node | Node[] | null, false);
  return out;
}

function folded(blocks: Read['blocks']): string[] {
  return blocks.map((block) => block.name).filter((name, index, names) => names[index - 1] !== name);
}

function firstBoxes(blocks: Read['blocks'], names: readonly string[]): Record<string, string> {
  return Object.fromEntries(names.map((name) => [name, blocks.find((block) => block.name === name)?.box]));
}

describe.each(SCREENS)('$name skeleton', ({ route, hold, blocks, noRows, kept = blocks.length }) => {
  it('draws the loaded screen with its content blank, in the same blocks', async () => {
    const answered = global.fetch;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    jest.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (hold.test(url)) await held;
      if (noRows?.test(url)) return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
      return answered(input, init);
    });
    await mount(route, { profile: 'full', theme: 'light' });
    const loading = read();
    await act(async () => release());
    await settle();
    const loaded = read();

    expect(loading.strays).toBe(0);
    expect(folded(loading.blocks)).toEqual(blocks);
    const shared = blocks.slice(0, kept);
    expect(folded(loaded.blocks).slice(0, kept)).toEqual(shared);
    expect(firstBoxes(loaded.blocks, shared)).toEqual(firstBoxes(loading.blocks, shared));
  });
});
