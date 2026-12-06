import { reportContext } from '../context';

describe('the context a report carries', () => {
  it('points at the last error Sentry sent, and carries no id when none was sent', () => {
    expect(reportContext('/profile', 'f2c1e0b5a3d84c4e9d8f7a6b5c4d3e2f').sentryEventId).toBe(
      'f2c1e0b5a3d84c4e9d8f7a6b5c4d3e2f',
    );
    expect('sentryEventId' in reportContext('/profile', null)).toBe(false);
  });
});
