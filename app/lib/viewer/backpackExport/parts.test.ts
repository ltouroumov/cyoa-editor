import { describe, expect, it } from 'vitest';

import { type Block, groupLines, partScale, planParts } from './parts';

const block = (top: number, bottom: number, keepWithNext = false): Block => ({
  top,
  bottom,
  items: [top],
  keepWithNext,
});
const tops = (parts: Block[][]) => parts.map((p) => p.map((b) => b.top));

describe('groupLines', () => {
  it('joins boxes that overlap vertically', () => {
    const lines = groupLines([
      { item: 0, top: 0, bottom: 100 },
      { item: 1, top: 0, bottom: 140 },
      { item: 2, top: 140, bottom: 200 },
    ]);
    expect(lines.map((l) => [l.top, l.bottom, l.items])).toEqual([
      [0, 140, [0, 1]],
      [140, 200, [2]],
    ]);
  });
});

describe('planParts', () => {
  it('cuts between blocks', () => {
    const blocks = [block(0, 40), block(40, 80), block(80, 120)];
    expect(tops(planParts(blocks, 100))).toEqual([[0, 40], [80]]);
  });
  it('moves a row header on with its first line', () => {
    const blocks = [block(0, 70), block(70, 80, true), block(80, 130)];
    expect(tops(planParts(blocks, 100))).toEqual([[0], [70, 80]]);
  });
  it('keeps a header with an oversized first line', () => {
    const blocks = [block(0, 70), block(70, 80, true), block(80, 500)];
    expect(tops(planParts(blocks, 100))).toEqual([[0], [70, 80]]);
  });
  it('gives an oversized block its own part', () => {
    const blocks = [block(0, 10), block(10, 500), block(500, 510)];
    expect(tops(planParts(blocks, 100))).toEqual([[0], [10], [500]]);
  });
  it('keeps every block exactly once', () => {
    const blocks = Array.from({ length: 1000 }, (_, i) =>
      block(i * 30, i * 30 + 30, i % 7 === 0),
    );
    expect(planParts(blocks, 100).flat()).toEqual(blocks);
  });
  it('plans nothing for no blocks', () => {
    expect(planParts([], 100)).toEqual([]);
  });
});

describe('partScale', () => {
  it('leaves a normal part alone', () => {
    expect(partScale(2000, 8000)).toBe(1);
  });
  it('shrinks a part the canvas cannot hold', () => {
    const s = partScale(2000, 40_000);
    expect(2000 * s * 40_000 * s).toBeLessThanOrEqual(16_000_000.01);
    expect(40_000 * s).toBeLessThanOrEqual(16_384);
  });
});
