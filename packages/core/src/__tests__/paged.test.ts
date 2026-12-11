import { describe, expect, it } from 'vitest';

import { pageOf } from '../paged';

const rows = Array.from({ length: 45 }, (_, index) => index + 1);

describe('pageOf', () => {
  it('cuts the list into pages and says where the page sits', () => {
    expect(pageOf(rows, 2, 20)).toMatchObject({ page: 2, pageCount: 3, total: 45, first: 21, last: 40 });
    expect(pageOf(rows, 2, 25)).toMatchObject({ page: 2, pageCount: 2, total: 45, first: 26, last: 45 });
  });

  it('gives the last page what is left', () => {
    expect(pageOf(rows, 3, 20)).toMatchObject({ first: 41, last: 45, rows: [41, 42, 43, 44, 45] });
  });

  it('reads a page past the end as the last page, after a filter shrank the list', () => {
    expect(pageOf(rows, 9, 20).page).toBe(3);
    expect(pageOf(rows.slice(0, 5), 3, 20)).toMatchObject({ page: 1, pageCount: 1, rows: [1, 2, 3, 4, 5] });
  });

  it('has one empty page for an empty list', () => {
    expect(pageOf([], 1, 20)).toEqual({ rows: [], page: 1, pageCount: 1, total: 0, first: 0, last: 0 });
  });

  it('stays cheap over 10,000 rows', () => {
    const many = Array.from({ length: 10_000 }, (_, index) => index + 1);
    const runs = Array.from({ length: 7 }, () => {
      const start = performance.now();
      pageOf(many, 250, 20);
      return performance.now() - start;
    }).sort((a, b) => a - b);
    expect(runs[3]).toBeLessThan(250);
    expect(pageOf(many, 250, 20)).toMatchObject({ page: 250, first: 4981, last: 5000 });
  });
});
