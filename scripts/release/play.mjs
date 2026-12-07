#!/usr/bin/env node
// A Google Play Developer Publishing API (androidpublisher v3) client for com.monicat.android with no
// dependencies: a service account signs its own JWT, and every change is one edit that is committed.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { readAabManifest } from './aab.mjs';

export const PACKAGE = 'com.monicat.android';
export const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
export const NOTES_LIMIT = 500;
export const PRODUCTION_FRACTION = 0.05;
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
const UPLOAD_API = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3';
const TOKEN_URI = 'https://oauth2.googleapis.com/token';

const USAGE = `usage: play.mjs <command>
  status [--track <id>]                          tracks, releases, versionCodes, rollout fractions
  upload --aab <path> [--track internal] [--notes <text>] [--lang en-US]
  promote --from <id> --to <id> [--fraction <f>] same versionCodes, no upload; production defaults to ${PRODUCTION_FRACTION}
  rollout --track <id> --fraction <f>            widen a staged rollout; 1 completes it
  halt --track <id>                              stop a staged rollout for new users
  resume --track <id>                            restart a halted rollout
  notes <text>                                   print the text trimmed as upload would send it
Track ids: internal, alpha (the first closed track), beta, production, or a custom closed track's id.
Key: $MONI_PLAY_KEY, default ~/.config/moni/play-service-account.json`;

export class UsageError extends Error {}

function trackId(value, flag) {
  if (!value || value.startsWith('--')) throw new UsageError(`${flag} needs a track id`);
  if (!/^[A-Za-z0-9._:-]+$/.test(value)) throw new UsageError(`${flag} ${value} is not a track id`);
  return value;
}

function fraction(value) {
  const f = Number(value);
  if (value === undefined || value === '' || !Number.isFinite(f) || f <= 0 || f > 1) {
    throw new UsageError(`--fraction must be a number above 0 and at most 1, got ${value}`);
  }
  return f;
}

export function parseCommand(argv) {
  const [kind, ...rest] = argv;
  const flags = {};
  const positional = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith('--')) {
      const value = rest[i + 1];
      if (value === undefined || value.startsWith('--'))
        throw new UsageError(`${rest[i]} needs a value`);
      flags[rest[i].slice(2)] = value;
      i++;
    } else positional.push(rest[i]);
  }
  const allow = (...names) => {
    const extra = Object.keys(flags).filter((name) => !names.includes(name));
    if (extra.length) throw new UsageError(`${kind} does not take --${extra.join(', --')}`);
  };
  switch (kind) {
    case 'status':
      allow('track');
      return {
        kind,
        track: flags.track === undefined ? undefined : trackId(flags.track, '--track'),
      };
    case 'upload':
      allow('aab', 'track', 'notes', 'lang');
      if (!flags.aab) throw new UsageError('upload needs --aab <path>');
      return {
        kind,
        aab: flags.aab,
        track: trackId(flags.track ?? 'internal', '--track'),
        notes: flags.notes,
        lang: flags.lang ?? 'en-US',
      };
    case 'promote': {
      allow('from', 'to', 'fraction');
      const from = trackId(flags.from, '--from');
      const to = trackId(flags.to, '--to');
      if (from === to) throw new UsageError('--from and --to are the same track');
      const f =
        flags.fraction === undefined
          ? to === 'production'
            ? PRODUCTION_FRACTION
            : 1
          : fraction(flags.fraction);
      return { kind, from, to, fraction: f };
    }
    case 'rollout':
      allow('track', 'fraction');
      return { kind, track: trackId(flags.track, '--track'), fraction: fraction(flags.fraction) };
    case 'halt':
    case 'resume':
      allow('track');
      return { kind, track: trackId(flags.track, '--track') };
    case 'notes':
      allow();
      return { kind, text: positional.join(' ') };
    default:
      throw new UsageError(kind ? `unknown command ${kind}` : 'no command');
  }
}

// Play keeps 500 characters per language. Whole lines are kept while they fit, so a cut never ends
// mid-word, and a single line longer than the limit is cut with an ellipsis.
export function trimNotes(text, limit = NOTES_LIMIT) {
  const clean = text.trim();
  if (clean.length <= limit) return clean;
  let out = '';
  for (const line of clean.split('\n')) {
    const next = out ? `${out}\n${line}` : line;
    if (next.length > limit) break;
    out = next;
  }
  return out || `${clean.slice(0, limit - 1).trimEnd()}…`;
}

const base64url = (value) => Buffer.from(value).toString('base64url');

export function jwtClaims(key, nowSeconds) {
  return {
    iss: key.client_email,
    scope: SCOPE,
    aud: key.token_uri ?? TOKEN_URI,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  };
}

export function signJwt(key, nowSeconds) {
  const header = { alg: 'RS256', typ: 'JWT', kid: key.private_key_id };
  const input = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(jwtClaims(key, nowSeconds)))}`;
  const signature = createSign('RSA-SHA256').update(input).sign(key.private_key, 'base64url');
  return `${input}.${signature}`;
}

export function keyPath(env = process.env) {
  return env.MONI_PLAY_KEY || join(homedir(), '.config/moni/play-service-account.json');
}

export function loadKey(path) {
  let key;
  try {
    key = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(
        `no Play service-account key at ${path}; see docs/SETUP.md › Play publishing`,
      );
    }
    throw new Error(`the Play service-account key at ${path} is not readable JSON`);
  }
  if (key.type !== 'service_account' || !key.client_email || !key.private_key) {
    throw new Error(`${path} is not a service-account JSON key`);
  }
  return key;
}

export async function accessToken(
  key,
  fetchImpl = fetch,
  nowSeconds = Math.floor(Date.now() / 1000),
) {
  const res = await fetchImpl(key.token_uri ?? TOKEN_URI, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: signJwt(key, nowSeconds),
    }).toString(),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new Error(
      `Google refused the service account ${key.client_email} (${res.status}): ${body.error_description ?? body.error ?? 'no detail'}. ` +
        'Check the key is current in Google Cloud › IAM › Service accounts › Keys.',
    );
  }
  return body.access_token;
}

export class PlayError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function createPlay({
  fetch: fetchImpl = fetch,
  token,
  packageName = PACKAGE,
  account = 'the service account',
}) {
  async function call(method, url, { json, body, contentType } = {}) {
    const headers = { authorization: `Bearer ${token}` };
    if (json !== undefined) headers['content-type'] = 'application/json';
    if (contentType) headers['content-type'] = contentType;
    const res = await fetchImpl(url, {
      method,
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
    });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      if (res.ok)
        throw new PlayError(res.status, `Play ${method} returned a body that is not JSON`);
    }
    if (res.ok) return data;
    const detail = data.error?.message ?? text.slice(0, 300);
    if (res.status === 401 || res.status === 403) {
      throw new PlayError(
        res.status,
        `Play refused ${account} (${res.status}): ${detail}\n` +
          `In Play Console › Users and permissions, invite ${account} with "Release apps to testing tracks" on ${packageName}` +
          ' (and "Release to production, exclude devices, and use Play App Signing" for production). A new invite can take a few minutes to apply.',
      );
    }
    throw new PlayError(
      res.status,
      `Play ${method} ${url.replace(/^https:\/\/[^/]+/, '')} failed (${res.status}): ${detail}`,
    );
  }
  const app = `${API}/applications/${packageName}`;
  return {
    insertEdit: () => call('POST', `${app}/edits`, { json: {} }),
    deleteEdit: (edit) => call('DELETE', `${app}/edits/${edit}`),
    commitEdit: (edit) => call('POST', `${app}/edits/${edit}:commit`),
    listTracks: (edit) => call('GET', `${app}/edits/${edit}/tracks`),
    getTrack: (edit, track) => call('GET', `${app}/edits/${edit}/tracks/${track}`),
    updateTrack: (edit, track, releases) =>
      call('PUT', `${app}/edits/${edit}/tracks/${track}`, { json: { track, releases } }),
    uploadBundle: (edit, bytes) =>
      call(
        'POST',
        `${UPLOAD_API}/applications/${packageName}/edits/${edit}/bundles?uploadType=media`,
        {
          body: bytes,
          contentType: 'application/octet-stream',
        },
      ),
  };
}

const codes = (release) => (release.versionCodes ?? []).map(Number);
const newest = (releases) =>
  releases.reduce(
    (best, r) => (best && Math.max(...codes(best)) >= Math.max(...codes(r)) ? best : r),
    undefined,
  );

function staged(f) {
  return f >= 1 ? { status: 'completed' } : { status: 'inProgress', userFraction: f };
}

function withoutRollout({ userFraction: _f, status: _s, ...release }) {
  return release;
}

export function promoteRelease(fromTrack, f) {
  const live = (fromTrack.releases ?? []).filter(
    (r) => r.status === 'completed' || r.status === 'inProgress',
  );
  const release = newest(live);
  if (!release)
    throw new Error(`${fromTrack.track} has no completed or rolling release to promote`);
  return { ...withoutRollout(release), ...staged(f) };
}

function changeRollout(track, from, update) {
  const releases = track.releases ?? [];
  const target = releases.find((r) => from.includes(r.status));
  if (!target) throw new Error(`${track.track} has no ${from.join(' or ')} release`);
  return releases.map((r) => (r === target ? update(r) : r));
}

// A completed rollout replaces the release it was staged over, so only it is sent.
export function rolloutReleases(track, f) {
  const releases = changeRollout(track, ['inProgress', 'halted'], (r) => ({
    ...withoutRollout(r),
    ...staged(f),
  }));
  return f >= 1
    ? releases.filter((r) => r.status !== 'completed' || !(track.releases ?? []).includes(r))
    : releases;
}

export function haltReleases(track) {
  return changeRollout(track, ['inProgress'], (r) => ({ ...r, status: 'halted' }));
}

export function resumeReleases(track) {
  return changeRollout(track, ['halted'], (r) => ({
    ...r,
    status: r.userFraction === undefined ? 'completed' : 'inProgress',
  }));
}

export function formatTracks(tracks) {
  return tracks
    .map(({ track, releases = [] }) => {
      if (!releases.length) return `${track}  (no releases)`;
      const lines = releases.map((r) => {
        const pct = r.userFraction === undefined ? '' : ` ${+(r.userFraction * 100).toFixed(2)}%`;
        return `  ${r.status}${pct}  versionCodes ${(r.versionCodes ?? []).join(', ') || '-'}  ${r.name ?? ''}`.trimEnd();
      });
      return [track, ...lines].join('\n');
    })
    .join('\n');
}

const DRAFT_APP = /draft app/i;

// One edit per command. A failure deletes the edit, so a half-made change never lingers for the next
// command to trip on.
async function inEdit(play, work) {
  const { id } = await play.insertEdit();
  try {
    return await work(id);
  } catch (error) {
    await play.deleteEdit(id).catch(() => {});
    throw error;
  }
}

async function updateAndCommit(play, edit, track, releases) {
  await play.updateTrack(edit, track, releases);
  try {
    await play.commitEdit(edit);
    return releases;
  } catch (error) {
    // An app that has never been published accepts only draft releases; the first one is rolled out
    // by hand in Play Console.
    if (!(error instanceof PlayError) || !DRAFT_APP.test(error.message)) throw error;
    const drafts = releases.map((r) => ({ ...withoutRollout(r), status: 'draft' }));
    await play.updateTrack(edit, track, drafts);
    await play.commitEdit(edit);
    return drafts;
  }
}

async function getTrackOrEmpty(play, edit, track) {
  try {
    return await play.getTrack(edit, track);
  } catch (error) {
    if (error instanceof PlayError && error.status === 404) return { track, releases: [] };
    throw error;
  }
}

export async function run(
  cmd,
  { play, readAab = readAabManifest, readFile = readFileSync, log = console.log },
) {
  switch (cmd.kind) {
    case 'notes':
      log(trimNotes(cmd.text));
      return;
    case 'status': {
      const tracks = await inEdit(play, async (edit) => {
        const found = cmd.track
          ? [await play.getTrack(edit, cmd.track)]
          : ((await play.listTracks(edit)).tracks ?? []);
        await play.deleteEdit(edit);
        return found;
      });
      log(formatTracks(tracks));
      return tracks;
    }
    case 'upload': {
      const manifest = readAab(cmd.aab);
      if (manifest.package !== PACKAGE)
        throw new Error(`${cmd.aab} is ${manifest.package}, not ${PACKAGE}`);
      const sent = await inEdit(play, async (edit) => {
        const highest = Math.max(
          0,
          ...((await getTrackOrEmpty(play, edit, cmd.track)).releases ?? []).flatMap(codes),
        );
        if (Number(manifest.versionCode) <= highest) {
          throw new Error(
            `versionCode ${manifest.versionCode} is not above ${highest} on ${cmd.track}; build a fresh AAB`,
          );
        }
        const bundle = await play.uploadBundle(edit, readFile(cmd.aab));
        const notes = cmd.notes ? trimNotes(cmd.notes) : '';
        const release = {
          name: `${bundle.versionCode} (${manifest.versionName})`,
          versionCodes: [String(bundle.versionCode)],
          status: 'completed',
          ...(notes && { releaseNotes: [{ language: cmd.lang, text: notes }] }),
        };
        return (await updateAndCommit(play, edit, cmd.track, [release]))[0];
      });
      log(`uploaded versionCode ${sent.versionCodes[0]} to ${cmd.track} as ${sent.status}`);
      if (sent.status === 'draft') {
        log(
          `The app is still a draft on Play: roll this release out once in Play Console › Test and release › ${cmd.track}.`,
        );
      }
      return sent;
    }
    case 'promote': {
      const sent = await inEdit(play, async (edit) => {
        const release = promoteRelease(await play.getTrack(edit, cmd.from), cmd.fraction);
        return (await updateAndCommit(play, edit, cmd.to, [release]))[0];
      });
      log(`promoted from ${cmd.from}\n${formatTracks([{ track: cmd.to, releases: [sent] }])}`);
      return sent;
    }
    case 'rollout':
    case 'halt':
    case 'resume': {
      const change = {
        rollout: (t) => rolloutReleases(t, cmd.fraction),
        halt: haltReleases,
        resume: resumeReleases,
      }[cmd.kind];
      const releases = await inEdit(play, async (edit) =>
        updateAndCommit(play, edit, cmd.track, change(await play.getTrack(edit, cmd.track))),
      );
      log(formatTracks([{ track: cmd.track, releases }]));
      return releases;
    }
  }
}

async function main() {
  let cmd;
  try {
    cmd = parseCommand(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n${USAGE}`);
    process.exit(2);
  }
  if (cmd.kind === 'notes') return run(cmd, {});
  const key = loadKey(keyPath());
  const token = await accessToken(key);
  await run(cmd, { play: createPlay({ token, account: key.client_email }) });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`play.mjs: ${error.message}`);
    process.exit(1);
  });
}
