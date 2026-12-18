// Which Supabase an automated check talks to. web-verify and time-first-pull use the local stack
// (`supabase start`, supabase/config.toml) unless MONI_SUPABASE=hosted names the dev project, whose
// keys stay in apps/mobile/.env.e2e. The hosted project's free log quota can't carry test traffic.
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** `local` unless MONI_SUPABASE is `hosted`; any other value is a typo, so it throws. */
export function supabaseTarget(env = process.env) {
  const target = env.MONI_SUPABASE || 'local';
  if (target !== 'local' && target !== 'hosted') throw new Error(`MONI_SUPABASE is local or hosted, got ${target}`);
  return target;
}

function status() {
  const out = execFileSync('supabase', ['status', '-o', 'env'], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const vars = Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]]));
  if (!vars.API_URL || !vars.PUBLISHABLE_KEY?.startsWith('sb_publishable_') || !vars.SECRET_KEY?.startsWith('sb_secret_'))
    throw new Error('supabase status gave no API_URL, sb_publishable_ or sb_secret_ key');
  return { url: vars.API_URL.replace(/\/+$/, ''), publishable: vars.PUBLISHABLE_KEY, secret: vars.SECRET_KEY };
}

/** The local stack's URL and demo keys, starting it first when it isn't up. Never stops anything. */
export function localSupabase() {
  try {
    return status();
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('the Supabase CLI is not on PATH; see docs/SETUP.md');
  }
  console.log('starting the local Supabase stack (supabase start)');
  execFileSync('supabase', ['start'], { cwd: REPO, stdio: ['ignore', 'ignore', 'inherit'] });
  return status();
}
