import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  formatUpdate,
  OtaError,
  playGate,
  previewComment,
  publishedUpdate,
  releasedRuntime,
  runtimeLine,
} from './ota.mjs';

const RUNTIME = '67060a0ece58e44187041514f12983a42b434a75';
const OTHER = '3ad5fdd94f09507648288f32ce3a57bd5a880965';
const TAG = 'android/v1.0.0+501234';

// eas-cli 28.3.1's --json output for an Android publish, as printed on 14 Dec 2026.
const PUBLISH = JSON.stringify([
  {
    id: '01a273bc-45e4-7884-bf35-0df3629efe2a',
    createdAt: '2026-12-14T08:47:28.228Z',
    group: 'afbc528d-a98e-4a66-b8dc-5841673b8d4a',
    branch: 'production',
    message: 'fix: wallet names wrap',
    runtimeVersion: RUNTIME,
    platform: 'android',
    manifestPermalink: 'https://u.expo.dev/update/01a273bc-45e4-7884-bf35-0df3629efe2a',
    isRollBackToEmbedded: false,
    gitCommitHash: 'efe9900fc675f95fa78cf7244909d31c3c36fc11',
  },
]);
const ROLLBACK = JSON.stringify([
  {
    id: '01a273bc-d033-7c83-84d3-4b2ec4c0f082',
    createdAt: '2026-12-14T08:48:03.635Z',
    group: 'fdd89eec-4bea-44ce-9247-1405eb052885',
    branch: 'production',
    message: 'Roll back to the Play build',
    runtimeVersion: RUNTIME,
    platform: 'android',
    manifestPermalink: 'https://u.expo.dev/update/01a273bc-d033-7c83-84d3-4b2ec4c0f082',
    isRollBackToEmbedded: true,
  },
]);

test('the tag line round-trips the runtime android.sh records', () => {
  const message = `${TAG}\n\n${runtimeLine(RUNTIME)}\n\n- fix: wallet names wrap`;
  assert.equal(releasedRuntime(message), RUNTIME);
});

test('a tag from before over-the-air updates has no runtime', () => {
  assert.equal(releasedRuntime(`${TAG}\n\n- feat: bill split`), null);
});

test('runtimeLine refuses anything but a 40-hex fingerprint', () => {
  assert.throws(() => runtimeLine('1.0.0'), OtaError);
});

test('the same fingerprint as the Play build may ship over the air', () => {
  assert.equal(playGate({ current: RUNTIME, released: RUNTIME, tag: TAG }), null);
});

test('a changed fingerprint needs a Play release and names both', () => {
  assert.equal(
    playGate({ current: OTHER, released: RUNTIME, tag: TAG }),
    `this needs a Play release: the native fingerprint is 3ad5fdd94f09 here and 67060a0ece58 in ${TAG}. See what changed with: npx expo-updates fingerprint:generate --platform android, or ship native changes with scripts/release/android.sh`,
  );
});

test('a Play build without expo-updates needs a Play release first', () => {
  assert.equal(
    playGate({ current: RUNTIME, released: null, tag: TAG }),
    `this needs a Play release: ${TAG} predates over-the-air updates (its tag has no runtime line)`,
  );
});

test('no Play release at all needs a Play release', () => {
  assert.match(
    playGate({ current: RUNTIME, released: null, tag: null }),
    /^this needs a Play release: no android\/v\* tag/,
  );
});

test('a publish reads back as its group, update and runtime', () => {
  assert.deepEqual(publishedUpdate(PUBLISH, { runtime: RUNTIME }), {
    id: '01a273bc-45e4-7884-bf35-0df3629efe2a',
    group: 'afbc528d-a98e-4a66-b8dc-5841673b8d4a',
    branch: 'production',
    runtime: RUNTIME,
    rollBackToEmbedded: false,
    link: 'https://u.expo.dev/update/01a273bc-45e4-7884-bf35-0df3629efe2a',
  });
});

test('a publish whose runtime differs from the checked one fails loudly', () => {
  assert.throws(() => publishedUpdate(PUBLISH, { runtime: OTHER }), /publish env drifted/);
});

test('a publish with no Android update fails', () => {
  assert.throws(() => publishedUpdate('[]'), /published 0 android updates/);
});

test('a rollback prints as a rollback to the installed build', () => {
  assert.equal(
    formatUpdate(publishedUpdate(ROLLBACK)),
    [
      'rollback to the installed build on production',
      'group     fdd89eec-4bea-44ce-9247-1405eb052885',
      'update    01a273bc-d033-7c83-84d3-4b2ec4c0f082',
      `runtime   ${RUNTIME}`,
      'manifest  https://u.expo.dev/update/01a273bc-d033-7c83-84d3-4b2ec4c0f082',
    ].join('\n'),
  );
});

const cli = fileURLToPath(new URL('./ota.mjs', import.meta.url));
const run = (args, input) => {
  try {
    return {
      code: 0,
      out: execFileSync('node', [cli, ...args], {
        input,
        encoding: 'utf8',
        stdio: 'pipe',
      }).trim(),
    };
  } catch (error) {
    return { code: error.status, out: error.stderr.trim() };
  }
};

test('the gate command exits 1 with the refusal ota.sh prints', () => {
  assert.deepEqual(run(['gate', OTHER, RUNTIME, TAG]).code, 1);
  assert.match(run(['gate', OTHER, RUNTIME, TAG]).out, /^this needs a Play release/);
  assert.deepEqual(run(['gate', RUNTIME, RUNTIME, TAG]), {
    code: 0,
    out: `runtime 67060a0ece58 matches ${TAG}`,
  });
});

test('released-runtime reads the tag message from stdin', () => {
  assert.deepEqual(run(['released-runtime'], `${TAG}\n\nruntime ${RUNTIME}\n`), {
    code: 0,
    out: RUNTIME,
  });
});

test('published reads eas JSON from a file', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'ota-')), 'eas.json');
  writeFileSync(file, PUBLISH);
  assert.match(run(['published', file, RUNTIME]).out, /^update on production\ngroup     afbc528d/);
});

test('the PR comment encodes the dev-client link to the update group', () => {
  const update = publishedUpdate(PUBLISH.replace('"production"', '"pr-42"'));
  assert.equal(
    previewComment(update, { projectId: 'd87a003d-1cc2-4aea-9fc3-497325c5703b', sha: '1a2b3c4d' }),
    [
      '### Try 1a2b3c4d on the phone',
      '',
      '<img src="https://qr.expo.dev/development-client?appScheme=moni-e2e&url=https%3A%2F%2Fu.expo.dev%2Fd87a003d-1cc2-4aea-9fc3-497325c5703b%2Fgroup%2Fafbc528d-a98e-4a66-b8dc-5841673b8d4a" width="200" alt="QR code for the update" />',
      '',
      'Scan with the camera to open it in the Moni E2E dev client (`build-apk.sh --dev`). No Metro needed.',
      '',
      '- Link: moni-e2e://expo-development-client/?url=https%3A%2F%2Fu.expo.dev%2Fd87a003d-1cc2-4aea-9fc3-497325c5703b%2Fgroup%2Fafbc528d-a98e-4a66-b8dc-5841673b8d4a',
      '- Branch `pr-42`, group `afbc528d-a98e-4a66-b8dc-5841673b8d4a`, runtime `67060a0ece58`',
    ].join('\n'),
  );
});
