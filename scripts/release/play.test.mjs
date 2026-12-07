import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { test } from 'node:test';

import { parseManifest } from './aab.mjs';
import {
  accessToken,
  createPlay,
  haltReleases,
  jwtClaims,
  parseCommand,
  resumeReleases,
  rolloutReleases,
  run,
  signJwt,
  trimNotes,
  UsageError,
} from './play.mjs';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const KEY = {
  type: 'service_account',
  client_email: 'release@moni.iam.gserviceaccount.com',
  private_key_id: 'kid-1',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  token_uri: 'https://oauth2.googleapis.com/token',
};
const APP =
  'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.monicat.android';
const UPLOAD =
  'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/com.monicat.android';

function fakePlay(routes) {
  const calls = [];
  const fetch = async (url, init) => {
    const call = `${init.method} ${url}`;
    calls.push(init.body instanceof Uint8Array ? call : init.body ? `${call} ${init.body}` : call);
    const route = routes[call] ?? routes[`${init.method} ${url.replace(/^https:\/\/[^/]+/, '')}`];
    const [status, body] = typeof route === 'function' ? route() : (route ?? [200, {}]);
    return new Response(JSON.stringify(body), { status });
  };
  return { calls, play: createPlay({ fetch, token: 't0k', account: KEY.client_email }) };
}

const silent = () => {};

test('the JWT claims ask Google for the androidpublisher scope for one hour', () => {
  assert.deepEqual(jwtClaims(KEY, 1_700_000_000), {
    iss: 'release@moni.iam.gserviceaccount.com',
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: 1_700_000_000,
    exp: 1_700_003_600,
  });
});

test('the JWT is RS256-signed by the service account key', () => {
  const [header, claims, signature] = signJwt(KEY, 1_700_000_000).split('.');
  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url')), {
    alg: 'RS256',
    typ: 'JWT',
    kid: 'kid-1',
  });
  assert.equal(
    JSON.parse(Buffer.from(claims, 'base64url')).iss,
    'release@moni.iam.gserviceaccount.com',
  );
  const ok = createVerify('RSA-SHA256')
    .update(`${header}.${claims}`)
    .verify(publicKey, signature, 'base64url');
  assert.equal(ok, true);
});

test('the token exchange posts a jwt-bearer grant and returns the access token', async () => {
  let sent;
  const fetch = async (url, init) => {
    sent = { url, body: new URLSearchParams(init.body) };
    return new Response(JSON.stringify({ access_token: 'ya29.x' }), { status: 200 });
  };
  assert.equal(await accessToken(KEY, fetch, 1_700_000_000), 'ya29.x');
  assert.equal(sent.url, 'https://oauth2.googleapis.com/token');
  assert.equal(sent.body.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');
  assert.equal(sent.body.get('assertion'), signJwt(KEY, 1_700_000_000));
});

test('a refused token exchange names the service account', async () => {
  const fetch = async () =>
    new Response(
      JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid JWT Signature.' }),
      { status: 400 },
    );
  await assert.rejects(
    accessToken(KEY, fetch, 1),
    /release@moni\.iam\.gserviceaccount\.com \(400\): Invalid JWT Signature\./,
  );
});

test('upload inserts an edit, checks the track, uploads, releases as completed and commits', async () => {
  const { calls, play } = fakePlay({
    [`POST ${APP}/edits`]: [200, { id: 'e1' }],
    [`GET ${APP}/edits/e1/tracks/internal`]: [
      200,
      { track: 'internal', releases: [{ versionCodes: ['489000'], status: 'completed' }] },
    ],
    [`POST ${UPLOAD}/edits/e1/bundles?uploadType=media`]: [200, { versionCode: 489687 }],
  });
  const sent = await run(
    {
      kind: 'upload',
      aab: 'app.aab',
      track: 'internal',
      notes: '- feat: split bills',
      lang: 'en-US',
    },
    {
      play,
      readAab: () => ({
        package: 'com.monicat.android',
        versionCode: '489687',
        versionName: '1.0.0',
      }),
      readFile: () => new Uint8Array([1, 2, 3]),
      log: silent,
    },
  );
  const release = {
    name: '489687 (1.0.0)',
    versionCodes: ['489687'],
    status: 'completed',
    releaseNotes: [{ language: 'en-US', text: '- feat: split bills' }],
  };
  assert.deepEqual(sent, release);
  assert.deepEqual(calls, [
    `POST ${APP}/edits {}`,
    `GET ${APP}/edits/e1/tracks/internal`,
    `POST ${UPLOAD}/edits/e1/bundles?uploadType=media`,
    `PUT ${APP}/edits/e1/tracks/internal ${JSON.stringify({ track: 'internal', releases: [release] })}`,
    `POST ${APP}/edits/e1:commit`,
  ]);
});

test('upload refuses a versionCode the track already passed, before sending the bundle', async () => {
  const { calls, play } = fakePlay({
    [`POST ${APP}/edits`]: [200, { id: 'e2' }],
    [`GET ${APP}/edits/e2/tracks/internal`]: [
      200,
      { track: 'internal', releases: [{ versionCodes: ['500000'], status: 'completed' }] },
    ],
  });
  await assert.rejects(
    run(
      { kind: 'upload', aab: 'app.aab', track: 'internal', lang: 'en-US' },
      {
        play,
        readAab: () => ({
          package: 'com.monicat.android',
          versionCode: '489687',
          versionName: '1.0.0',
        }),
        log: silent,
      },
    ),
    /versionCode 489687 is not above 500000 on internal/,
  );
  assert.deepEqual(calls, [
    `POST ${APP}/edits {}`,
    `GET ${APP}/edits/e2/tracks/internal`,
    `DELETE ${APP}/edits/e2`,
  ]);
});

test('a never-published app gets the release as a draft', async () => {
  let commits = 0;
  const { calls, play } = fakePlay({
    [`POST ${APP}/edits`]: [200, { id: 'e3' }],
    [`GET ${APP}/edits/e3/tracks/internal`]: [404, { error: { message: 'Track not found' } }],
    [`POST ${UPLOAD}/edits/e3/bundles?uploadType=media`]: [200, { versionCode: 7 }],
    [`POST ${APP}/edits/e3:commit`]: () =>
      commits++
        ? [200, {}]
        : [
            400,
            { error: { message: 'Only releases with status draft may be created on draft app.' } },
          ],
  });
  const sent = await run(
    { kind: 'upload', aab: 'a.aab', track: 'internal', lang: 'en-US' },
    {
      play,
      readAab: () => ({ package: 'com.monicat.android', versionCode: '7', versionName: '1.0.0' }),
      readFile: () => new Uint8Array(),
      log: silent,
    },
  );
  assert.deepEqual(sent, { name: '7 (1.0.0)', versionCodes: ['7'], status: 'draft' });
  assert.equal(
    calls.at(-2),
    `PUT ${APP}/edits/e3/tracks/internal ${JSON.stringify({ track: 'internal', releases: [sent] })}`,
  );
});

test('a 403 points at the Play Console permission and deletes the edit', async () => {
  const { calls, play } = fakePlay({
    [`POST ${APP}/edits`]: [200, { id: 'e4' }],
    [`GET ${APP}/edits/e4/tracks`]: [
      403,
      { error: { message: 'The caller does not have permission' } },
    ],
  });
  await assert.rejects(
    run({ kind: 'status' }, { play, log: silent }),
    /Play refused release@moni\.iam\.gserviceaccount\.com \(403\): The caller does not have permission\nIn Play Console › Users and permissions, invite release@moni\.iam\.gserviceaccount\.com with "Release apps to testing tracks" on com\.monicat\.android/,
  );
  assert.equal(calls.at(-1), `DELETE ${APP}/edits/e4`);
});

test('status lists every track and discards its edit', async () => {
  const { calls, play } = fakePlay({
    [`POST ${APP}/edits`]: [200, { id: 'e5' }],
    [`GET ${APP}/edits/e5/tracks`]: [
      200,
      {
        tracks: [
          {
            track: 'production',
            releases: [
              { name: '9 (1.1.0)', versionCodes: ['9'], status: 'inProgress', userFraction: 0.05 },
            ],
          },
          { track: 'alpha' },
          {
            track: 'internal',
            releases: [{ name: '9 (1.1.0)', versionCodes: ['9'], status: 'completed' }],
          },
        ],
      },
    ],
  });
  const lines = [];
  await run({ kind: 'status' }, { play, log: (line) => lines.push(line) });
  assert.equal(
    lines.join('\n'),
    [
      'production',
      '  inProgress 5%  versionCodes 9  9 (1.1.0)',
      'alpha  (no releases)',
      'internal',
      '  completed  versionCodes 9  9 (1.1.0)',
    ].join('\n'),
  );
  assert.deepEqual(calls, [
    `POST ${APP}/edits {}`,
    `GET ${APP}/edits/e5/tracks`,
    `DELETE ${APP}/edits/e5`,
  ]);
});

test('promote to production stages the same versionCodes at 5% without uploading', async () => {
  const { calls, play } = fakePlay({
    [`POST ${APP}/edits`]: [200, { id: 'e6' }],
    [`GET ${APP}/edits/e6/tracks/internal`]: [
      200,
      {
        track: 'internal',
        releases: [
          { name: '8 (1.0.0)', versionCodes: ['8'], status: 'completed' },
          {
            name: '9 (1.1.0)',
            versionCodes: ['9'],
            status: 'completed',
            releaseNotes: [{ language: 'en-US', text: 'n' }],
          },
        ],
      },
    ],
  });
  await run(parseCommand(['promote', '--from', 'internal', '--to', 'production']), {
    play,
    log: silent,
  });
  const release = {
    name: '9 (1.1.0)',
    versionCodes: ['9'],
    releaseNotes: [{ language: 'en-US', text: 'n' }],
    status: 'inProgress',
    userFraction: 0.05,
  };
  assert.deepEqual(calls, [
    `POST ${APP}/edits {}`,
    `GET ${APP}/edits/e6/tracks/internal`,
    `PUT ${APP}/edits/e6/tracks/production ${JSON.stringify({ track: 'production', releases: [release] })}`,
    `POST ${APP}/edits/e6:commit`,
  ]);
});

test('commands validate tracks and fractions', () => {
  assert.deepEqual(parseCommand(['promote', '--from', 'internal', '--to', 'alpha']), {
    kind: 'promote',
    from: 'internal',
    to: 'alpha',
    fraction: 1,
  });
  assert.deepEqual(parseCommand(['promote', '--from', 'alpha', '--to', 'production']), {
    kind: 'promote',
    from: 'alpha',
    to: 'production',
    fraction: 0.05,
  });
  assert.deepEqual(parseCommand(['rollout', '--track', 'production', '--fraction', '0.2']), {
    kind: 'rollout',
    track: 'production',
    fraction: 0.2,
  });
  assert.deepEqual(parseCommand(['upload', '--aab', 'a.aab']), {
    kind: 'upload',
    aab: 'a.aab',
    track: 'internal',
    notes: undefined,
    lang: 'en-US',
  });
  for (const f of ['0', '1.5', '-0.1', 'abc']) {
    assert.throws(
      () => parseCommand(['rollout', '--track', 'production', '--fraction', f]),
      UsageError,
      f,
    );
  }
  assert.throws(() => parseCommand(['rollout', '--track', 'production']), UsageError);
  assert.throws(() => parseCommand(['promote', '--from', 'alpha', '--to', 'alpha']), /same track/);
  assert.throws(() => parseCommand(['halt', '--track', 'prod/x']), /not a track id/);
  assert.throws(() => parseCommand(['upload']), /--aab/);
  assert.throws(
    () => parseCommand(['halt', '--track', 'production', '--fraction', '0.5']),
    /does not take --fraction/,
  );
  assert.throws(() => parseCommand(['ship']), /unknown command ship/);
});

test('rollout, halt and resume change only the staged release', () => {
  const fallback = { name: '8', versionCodes: ['8'], status: 'completed' };
  const staged = { name: '9', versionCodes: ['9'], status: 'inProgress', userFraction: 0.05 };
  const track = { track: 'production', releases: [fallback, staged] };
  assert.deepEqual(rolloutReleases(track, 0.2), [
    fallback,
    { name: '9', versionCodes: ['9'], status: 'inProgress', userFraction: 0.2 },
  ]);
  assert.deepEqual(rolloutReleases(track, 1), [
    { name: '9', versionCodes: ['9'], status: 'completed' },
  ]);
  const halted = haltReleases(track);
  assert.deepEqual(halted, [fallback, { ...staged, status: 'halted' }]);
  assert.deepEqual(resumeReleases({ track: 'production', releases: halted }), [fallback, staged]);
  assert.throws(
    () => haltReleases({ track: 'production', releases: [fallback] }),
    /production has no inProgress release/,
  );
});

test('release notes keep whole lines within 500 characters', () => {
  assert.equal(trimNotes('  short  '), 'short');
  const lines = Array.from(
    { length: 30 },
    (_, i) => `- feat: change number ${String(i).padStart(2, '0')}`,
  );
  const trimmed = trimNotes(lines.join('\n'));
  assert.equal(trimmed, lines.slice(0, 20).join('\n'));
  assert.equal(trimmed.length, 499);
  const long = trimNotes('x'.repeat(600));
  assert.equal(long.length, 500);
  assert.equal(long.at(-1), '…');
});

function field(number, value) {
  const varint = (n) => {
    const out = [];
    for (let v = BigInt(n); ; v >>= 7n) {
      if (v < 0x80n) return [...out, Number(v)];
      out.push(Number(v & 0x7fn) | 0x80);
    }
  };
  if (typeof value === 'number') return Buffer.from([...varint(number << 3), ...varint(value)]);
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return Buffer.concat([
    Buffer.from([...varint((number << 3) | 2), ...varint(bytes.length)]),
    bytes,
  ]);
}

test('the bundle manifest reader finds package, versionCode and versionName', () => {
  const attr = (name, value, compiledInt) =>
    field(
      4,
      Buffer.concat([
        field(1, 'http://schemas.android.com/apk/res/android'),
        field(2, name),
        ...(value ? [field(3, value)] : []),
        ...(compiledInt ? [field(6, field(7, field(6, compiledInt)))] : []),
      ]),
    );
  const manifest = field(
    1,
    Buffer.concat([
      field(3, 'manifest'),
      attr('versionCode', '', 489687),
      attr('versionName', '1.2.0'),
      attr('package', 'com.monicat.android'),
      field(5, field(1, field(3, 'application'))),
    ]),
  );
  assert.deepEqual(parseManifest(manifest), {
    package: 'com.monicat.android',
    versionCode: '489687',
    versionName: '1.2.0',
  });
});
