import { currencyName } from '../currency-words';

describe('currencyName', () => {
  it('writes currency names in sentence case', () => {
    expect(currencyName('MYR')).toBe('Malaysian ringgit');
    expect(currencyName('usd')).toBe('US dollar');
    expect(currencyName('EUR')).toBe('Euro');
    expect(currencyName('XYZ')).toBe('XYZ');
  });
});
