import { env } from 'node:process';
import { fileURLToPath } from 'node:url';
import { withSentryConfig } from '@sentry/nextjs/config';

// The monorepo root, stated so a git worktree nested inside the main checkout doesn't pick the outer lockfile.
const root = fileURLToPath(new URL('../..', import.meta.url));
// docs/legal/*.md import as their text (src/components/legal/docs.ts).
const markdownLoader = fileURLToPath(new URL('./scripts/markdown-loader.cjs', import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@repo/ai', '@repo/brand', '@repo/core', '@repo/data', '@repo/design', '@repo/types'],
  outputFileTracingRoot: root,
  turbopack: { root, rules: { '*.md': { loaders: [markdownLoader], as: '*.js' } } },
};

// Without a DSN the build is the plain Next.js build. Source maps upload only when SENTRY_AUTH_TOKEN is set.
const uploadSourceMaps = Boolean(env.SENTRY_AUTH_TOKEN);

export default env.NEXT_PUBLIC_SENTRY_DSN
  ? withSentryConfig(nextConfig, {
      org: env.SENTRY_ORG,
      project: env.SENTRY_PROJECT,
      authToken: env.SENTRY_AUTH_TOKEN,
      telemetry: false,
      silent: !env.CI,
      widenClientFileUpload: true,
      sourcemaps: { upload: uploadSourceMaps, delete: true },
      release: { create: uploadSourceMaps },
    })
  : nextConfig;
