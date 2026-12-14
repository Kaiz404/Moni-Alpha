#!/usr/bin/env node
// The decisions ota.sh makes from what git and eas-cli print: which runtime the last Play release
// carries, whether this checkout can still ship to it over the air, and what an update publish or a
// rollback produced. ota.sh does the I/O; everything here is a pure function of text.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const CHANNELS = ['production', 'preview'];
// android.sh writes this line into the android/v* tag it pushes, so the tag says which native build
// the testers have.
export const RUNTIME_LINE = /^runtime ([0-9a-f]{40})$/m;

export class OtaError extends Error {}

export function runtimeLine(runtime) {
  if (!/^[0-9a-f]{40}$/.test(runtime)) throw new OtaError(`"${runtime}" is not a fingerprint`);
  return `runtime ${runtime}`;
}

export function releasedRuntime(tagMessage) {
  return tagMessage.match(RUNTIME_LINE)?.[1] ?? null;
}

// A Play build only runs an update whose runtime equals its own, so a different fingerprint means
// native code or app config changed and testers need a new build from Play first.
export function playGate({ current, released, tag }) {
  if (!tag) {
    return `this needs a Play release: no android/v* tag is an ancestor of this commit, so testers have no build to update`;
  }
  if (!released) {
    return `this needs a Play release: ${tag} predates over-the-air updates (its tag has no runtime line)`;
  }
  if (current !== released) {
    return `this needs a Play release: the native fingerprint is ${current.slice(0, 12)} here and ${released.slice(0, 12)} in ${tag}. See what changed with: npx expo-updates fingerprint:generate --platform android, or ship native changes with scripts/release/android.sh`;
  }
  return null;
}

// eas update --json and eas update:rollback --json print one entry per platform.
export function publishedUpdate(json, { runtime, platform = 'android' } = {}) {
  const entries = JSON.parse(json);
  if (!Array.isArray(entries)) throw new OtaError('eas printed no list of updates');
  const ours = entries.filter((u) => u.platform === platform);
  if (ours.length !== 1) {
    throw new OtaError(`eas published ${ours.length} ${platform} updates, expected one`);
  }
  const [update] = ours;
  if (runtime && update.runtimeVersion !== runtime) {
    throw new OtaError(
      `eas published runtime ${update.runtimeVersion}, but this checkout resolves ${runtime}; the publish env drifted from the build env`,
    );
  }
  return {
    id: update.id,
    group: update.group,
    branch: update.branch,
    runtime: update.runtimeVersion,
    rollBackToEmbedded: update.isRollBackToEmbedded === true,
    link: update.manifestPermalink,
  };
}

export function formatUpdate(update) {
  const kind = update.rollBackToEmbedded ? 'rollback to the installed build' : 'update';
  return [
    `${kind} on ${update.branch}`,
    `group     ${update.group}`,
    `update    ${update.id}`,
    `runtime   ${update.runtime}`,
    `manifest  ${update.link}`,
  ].join('\n');
}

// The QR opens the update in the Moni E2E dev client, which loads it from EAS without Metro.
export function previewComment(update, { projectId, sha }) {
  const manifest = `https://u.expo.dev/${projectId}/group/${update.group}`;
  const link = `moni-e2e://expo-development-client/?url=${encodeURIComponent(manifest)}`;
  const qr = `https://qr.expo.dev/development-client?appScheme=moni-e2e&url=${encodeURIComponent(manifest)}`;
  return [
    `### Try ${sha} on the phone`,
    '',
    `<img src="${qr}" width="200" alt="QR code for the update" />`,
    '',
    'Scan with the camera to open it in the Moni E2E dev client (`build-apk.sh --dev`). No Metro needed.',
    '',
    `- Link: ${link}`,
    `- Branch \`${update.branch}\`, group \`${update.group}\`, runtime \`${update.runtime.slice(0, 12)}\``,
  ].join('\n');
}

function main([command, ...args]) {
  switch (command) {
    case 'runtime-line':
      return runtimeLine(args[0] ?? '');
    case 'released-runtime':
      return releasedRuntime(readFileSync(0, 'utf8')) ?? '';
    case 'gate': {
      const [current, released, tag] = args;
      const refusal = playGate({
        current,
        released: released || null,
        tag: tag || null,
      });
      if (refusal) throw new OtaError(refusal);
      return `runtime ${current.slice(0, 12)} matches ${tag}`;
    }
    case 'published':
      return formatUpdate(
        publishedUpdate(readFileSync(args[0], 'utf8'), {
          runtime: args[1],
        }),
      );
    case 'preview-comment':
      return previewComment(publishedUpdate(readFileSync(args[0], 'utf8')), {
        projectId: args[1],
        sha: args[2],
      });
    default:
      throw new OtaError(
        'usage: ota.mjs runtime-line <fp> | released-runtime < tag | gate <current> <released> <tag> | published <eas.json> [runtime] | preview-comment <eas.json> <projectId> <sha>',
      );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(main(process.argv.slice(2)));
  } catch (error) {
    if (!(error instanceof OtaError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}
