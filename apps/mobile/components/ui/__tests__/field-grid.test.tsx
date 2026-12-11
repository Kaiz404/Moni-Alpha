import { fieldRows } from '@/components/ui/field-grid';

const names = (fields: string[]) =>
  fieldRows(fields.map((name) => ({ name }))).map((row) => row.map((field) => field.name));

describe('fieldRows', () => {
  it('gives Check and approve and Type it the category on its own row, then pairs', () => {
    expect(names(['category', 'wallet', 'date', 'place'])).toEqual([
      ['category'],
      ['wallet', 'date'],
      ['place'],
    ]);
  });

  it("gives a transaction's tiles the category on its own row, then pairs", () => {
    expect(names(['category', 'wallet', 'type', 'source'])).toEqual([
      ['category'],
      ['wallet', 'type'],
      ['source'],
    ]);
  });

  it('pairs a transfer, which has no category, two to a row', () => {
    expect(names(['from', 'to', 'type', 'source'])).toEqual([
      ['from', 'to'],
      ['type', 'source'],
    ]);
    expect(names(['from', 'to', 'date'])).toEqual([['from', 'to'], ['date']]);
  });

  it('never pairs a field with the category, wherever the category sits', () => {
    expect(names(['wallet', 'category', 'date', 'place'])).toEqual([
      ['wallet'],
      ['category'],
      ['date', 'place'],
    ]);
  });
});
