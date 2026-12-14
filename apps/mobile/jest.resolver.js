// Reanimated 4.7 and worklets keep native-only files that need a device; their resolver picks the web
// files under Jest. Worklets' half treats any path holding its name as its own, and pnpm's store folder
// for reanimated (and anything else that peers on worklets) holds it, so it reads them without the store.
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

const PNPM_STORE_DIR = /[\\/]node_modules[\\/]\.pnpm[\\/][^\\/]+/;

module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    basedir: options.basedir.replace(PNPM_STORE_DIR, ''),
    defaultResolver: (path, resolved) =>
      options.defaultResolver(path, {
        ...resolved,
        basedir: options.basedir,
      }),
  });
