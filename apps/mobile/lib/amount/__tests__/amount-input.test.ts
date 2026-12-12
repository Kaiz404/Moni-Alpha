import {
  pressAmountKey,
  groupTypedAmount,
  readAmount,
  type AmountKey,
} from '@/lib/amount/amount-input';

const type = (keys: AmountKey[], from = '', currency = 'MYR') =>
  keys.reduce((typed, key) => pressAmountKey(typed, key, currency), from);

describe('amount input', () => {
  it('holds two decimals: 1 2 . 5 0 7 reads 12.50', () => {
    const typed = type(['1', '2', '.', '5', '0', '7']);

    expect(readAmount(typed, 'MYR')).toEqual({
      display: '12.50',
      value: 12.5,
      minor: 1250,
    });
  });

  it('removes the last character on backspace', () => {
    expect(readAmount(type(['back'], '12.50'), 'MYR').display).toBe('12.5');
  });

  it('ignores a tenth digit before the point', () => {
    expect(
      type(['1', '2', '3', '4', '5', '6', '7', '8', '9', '1']),
    ).toBe('123456789');
  });

  it('groups thousands and reads an empty amount as 0', () => {
    expect(readAmount('1250.5', 'MYR').display).toBe('1,250.5');
    expect(readAmount('', 'MYR')).toEqual({ display: '0', value: 0, minor: 0 });
  });

  it('reads a trailing point as the whole amount', () => {
    expect(readAmount(type(['2', '0', '.']), 'MYR')).toEqual({
      display: '20.',
      value: 20,
      minor: 2000,
    });
  });

  it('starts a lone point as 0. and replaces a leading zero', () => {
    expect(type(['.', '5'])).toBe('0.5');
    expect(type(['0', '7'])).toBe('7');
    expect(type(['.', '.'])).toBe('0.');
  });

  it('takes no point in yen: 1 2 . 5 reads 125', () => {
    expect(type(['1', '2', '.', '5'], '', 'JPY')).toBe('125');
    expect(pressAmountKey('12', '.', 'JPY')).toBe('12');
    expect(readAmount('1234.5', 'JPY')).toEqual({ display: '1,234', value: 1234, minor: 123400 });
  });
});

describe('groupTypedAmount', () => {
  it('groups thousands as the amount is typed', () => {
    const typed = [...'2281.80'].reduce<string[]>(
      (shown, key) => [...shown, groupTypedAmount(`${shown.at(-1) ?? ''}${key}`, shown.at(-1) ?? '', 'MYR')],
      [],
    );
    expect(typed).toEqual(['2', '22', '228', '2,281', '2,281.', '2,281.8', '2,281.80']);
  });

  it('reads a pasted or comma-typed amount the same way', () => {
    expect(groupTypedAmount('1234567.5', '', 'MYR')).toBe('1,234,567.5');
    expect(groupTypedAmount('12,34', '', 'MYR')).toBe('12.34');
    expect(groupTypedAmount('12,345', '', 'MYR')).toBe('12,345');
    expect(groupTypedAmount('0.50', '', 'MYR')).toBe('0.50');
    expect(groupTypedAmount('007', '', 'MYR')).toBe('7');
  });

  it('backspace on a comma takes the digit before it', () => {
    expect(groupTypedAmount('2281', '2,281', 'MYR')).toBe('281');
    expect(groupTypedAmount('2,28', '2,281', 'MYR')).toBe('228');
  });

  it('reads a typed comma as the decimal mark, so 99,5 never reads 995', () => {
    const typed = [...'99,5'].reduce(
      (shown, key) => groupTypedAmount(`${shown}${key}`, shown, 'MYR'),
      '',
    );
    expect(typed).toBe('99.5');
  });

  it('does nothing for a point or a decimal comma typed in yen', () => {
    const typed = [...'1234.56'].reduce(
      (shown, key) => groupTypedAmount(`${shown}${key}`, shown, 'JPY'),
      '',
    );
    expect(typed).toBe('123,456');
    expect(groupTypedAmount('1,234.', '1,234', 'JPY')).toBe('1,234');
    expect(groupTypedAmount('1,234,', '1,234', 'JPY')).toBe('1,234');
  });
});
