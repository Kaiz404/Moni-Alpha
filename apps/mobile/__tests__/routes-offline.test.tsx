// First: the harness sets the fake fetch and the native-module mocks before the app loads.
import { ROUTES, setNetwork, visit } from './support/route-harness';

describe('offline', () => {
  afterEach(() => {
    setNetwork(true);
  });
  it.each(Object.entries(ROUTES).filter(([, spec]) => !spec.signedOut))('%s opens from cache', async (_file, spec) => {
    await visit(spec.seeded, { profile: 'full', theme: 'light' });
    setNetwork(false);
    await visit(spec.seeded, { profile: 'full', theme: 'light' });
  });
});
