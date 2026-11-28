import { describe, expect, it } from 'vitest';
import { evaluateBudgets } from './size-budget.mjs';

const limits = { jsGzipBytes: 100, fontBytes: 200 };
const base = { jsGzipBytes: 0, fontBytes: 0, rasterFiles: [] as string[] };

describe('evaluateBudgets', () => {
  it('passes under the limits', () => {
    expect(evaluateBudgets({ ...base, jsGzipBytes: 99, fontBytes: 199 }, limits).ok).toBe(true);
  });
  it('passes exactly at the limits', () => {
    expect(evaluateBudgets({ ...base, jsGzipBytes: 100, fontBytes: 200 }, limits).ok).toBe(true);
  });
  it('fails when JS is over', () => {
    const r = evaluateBudgets({ ...base, jsGzipBytes: 101 }, limits);
    expect(r.ok).toBe(false);
    expect(r.breaches).toHaveLength(1);
  });
  it('fails when fonts are over', () => {
    expect(evaluateBudgets({ ...base, fontBytes: 201 }, limits).ok).toBe(false);
  });
  it('fails on any raster file', () => {
    const r = evaluateBudgets({ ...base, rasterFiles: ['dist/a.png'] }, limits);
    expect(r.ok).toBe(false);
    expect(r.breaches[0]).toContain('a.png');
  });
});
