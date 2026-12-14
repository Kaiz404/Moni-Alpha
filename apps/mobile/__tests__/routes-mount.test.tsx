// First: the harness sets the fake fetch and the native-module mocks before the app loads.
import {
  brokenValues,
  discoverRouteFiles,
  mount,
  noise,
  rawTextOutsideText,
  ROUTES,
  settle,
  visit,
  type Mount,
} from './support/route-harness';

import {
  act,
  cleanup,
  fireEvent,
  screen,
} from 'expo-router/testing-library';
import { Share } from 'react-native';

import { dismissSheet } from '@/lib/sheet/sheet-store';
import { clearStore } from '@/lib/store';
import { dismissToast } from '@/lib/toast/toast-store';
import type { Profile } from './support/fake-backend';

const discovered = discoverRouteFiles();
const layouts = discovered.filter((file) =>
  file.endsWith('_layout.tsx'),
);
const screens = discovered.filter(
  (file) => !file.endsWith('_layout.tsx'),
);

it('has a row for every route file, and every layout is mounted through a screen under it', () => {
  expect([...screens].sort()).toEqual(Object.keys(ROUTES).sort());
  const orphans = layouts.filter((layout) => {
    const dir = layout.replace('_layout.tsx', '');
    return !screens.some((file) => file.startsWith(dir));
  });
  expect(orphans).toEqual([]);
});

it('flags a string or a stray 0 outside Text, and leaves Text alone', () => {
  const tree = {
    type: 'View',
    children: [
      { type: 'Text', children: ['fine'] },
      '0',
      { type: 'RCTScrollView', children: ['Hi'] },
    ],
  };
  expect(rawTextOutsideText(tree)).toEqual([
    '"0" inside View',
    '"Hi" inside RCTScrollView',
  ]);
});

describe.each(Object.entries(ROUTES))('%s', (_file, spec) => {
  const { signedOut } = spec;
  it('seeded: rows land under the mounted page in light, then opens from cache in dark', async () => {
    await visit(spec.seeded, {
      profile: 'full',
      theme: 'light',
      signedOut,
    });
    await visit(spec.seeded, {
      profile: 'full',
      theme: 'dark',
      signedOut,
    });
  });
  it('empty first run, in light and dark', async () => {
    await visit(spec.empty, {
      profile: 'empty',
      theme: 'light',
      signedOut,
    });
    await visit(spec.empty, {
      profile: 'empty',
      theme: 'dark',
      signedOut,
    });
  });
});

const pressableIds = (): string[] => [
  ...new Set(
    screen
      .queryAllByTestId(/./)
      .filter(
        (node) =>
          node.props.onClick != null ||
          node.props.onStartShouldSetResponder != null,
      )
      .map((node) => node.props.testID as string),
  ),
];

/**
 * Presses every control a route shows, then every control that press revealed (a sheet's
 * options, a confirm), each from a fresh mount. Too slow for the default run:
 * `pnpm --filter moni test:taps`.
 */
(process.env.TAP_EVERY_CONTROL === '1' ? describe : describe.skip)(
  'every control',
  () => {
    const MAX_DEPTH = 2;
    const pressed = new Set<string>();
    const cases = Object.entries(ROUTES).flatMap(([file, spec]) => [
      [`${file} seeded`, spec.seeded.href, 'full', spec.signedOut],
      [`${file} empty`, spec.empty.href, 'empty', spec.signedOut],
    ]) as [string, string, Profile, true | undefined][];

    afterAll(() => {
      process.stdout.write(`Pressed ${pressed.size} controls\n`);
    });

    it.each(cases)(
      '%s',
      async (_label, href, profile, signedOut) => {
        jest
          .spyOn(Share, 'share')
          .mockResolvedValue({ action: 'dismissedAction' });
        const options: Mount = { profile, theme: 'light', signedOut };
        const failures: string[] = [];
        const queue: string[][] = [[]];
        while (queue.length > 0) {
          const path = queue.shift() as string[];
          dismissSheet();
          dismissToast();
          await clearStore();
          await mount(href, options);
          try {
            for (const testID of path) {
              // A press that opens a sheet answers once the sheet closes, which fireEvent would wait for.
              await act(async () => {
                void fireEvent.press(
                  screen.getAllByTestId(testID)[0],
                );
              });
              await settle();
            }
            const raw = [
              ...rawTextOutsideText(screen.toJSON()),
              ...brokenValues(screen.toJSON()),
            ];
            if (noise.length > 0 || raw.length > 0) {
              failures.push(
                `${path.join(' > ')}: ${[...noise, ...raw].join(' || ')}`,
              );
            }
            if (path.length < MAX_DEPTH) {
              for (const testID of pressableIds()) {
                if (pressed.has(testID)) continue;
                pressed.add(testID);
                queue.push([...path, testID]);
              }
            }
          } catch (error) {
            failures.push(
              `${path.join(' > ')}: ${(error as Error).stack}`,
            );
          }
          noise.length = 0;
          await cleanup();
        }
        expect(failures).toEqual([]);
      },
      590_000,
    );
  },
);
