import { describe, expect, it } from 'vitest';
import type { ConversionItem } from './types';
import { defaultOptions } from './options';
import { ConversionRunner } from './runner';
import { parsePages } from './lib/pdf';

function csvItem(name: string, target = 'json'): ConversionItem {
  return {
    id: name,
    file: new File(['name,score\nalpha,42\nbeta,47\n'], name, { type: 'text/csv' }),
    from: 'csv',
    target,
    status: 'ready',
    progress: 0,
  };
}

describe('conversion runner', () => {
  it('runs a queue, reports progress and avoids duplicate output names', async () => {
    const updates: string[] = [];
    const progress: Array<[number, number]> = [];
    const runner = new ConversionRunner({
      onUpdate: (item) => updates.push(`${item.id}:${item.status}`),
      onBatchProgress: (done, total) => progress.push([done, total]),
    });

    const items = [csvItem('data.csv'), csvItem('data.csv')];
    await runner.run(items, defaultOptions());

    expect(items.map((item) => item.status)).toEqual(['done', 'done']);
    expect(items[0].result?.filename).toBe('data.json');
    expect(items[1].result?.filename).toBe('data (2).json');
    expect(await items[0].result?.blob.text()).toContain('"alpha"');
    expect(progress).toEqual([
      [1, 2],
      [2, 2],
    ]);
    expect(updates).toContain('data.csv:working');
    expect(updates.at(-1)).toBe('data.csv:done');
  });

  it('avoids names already used by results outside the queue', async () => {
    const runner = new ConversionRunner({ onUpdate: () => {} });
    const item = csvItem('data.csv');
    await runner.run([item], defaultOptions(), ['data.json']);
    expect(item.status).toBe('done');
    expect(item.result?.filename).toBe('data (2).json');
  });

  it('reports unsupported pairs without throwing', async () => {
    const runner = new ConversionRunner({ onUpdate: () => {} });
    const item = csvItem('data.csv', 'mp4');
    await runner.run([item], defaultOptions());
    expect(item.status).toBe('error');
    expect(item.error).toMatch(/No converter handles CSV to MP4/);
  });
});

describe('page selection', () => {
  it('parses ranges, single pages and deduplicates', () => {
    expect(parsePages('', 4)).toEqual([1, 2, 3, 4]);
    expect(parsePages('1-3,5', 6)).toEqual([1, 2, 3, 5]);
    expect(parsePages('5,1,3-2', 6)).toEqual([1, 2, 3, 5]);
    expect(parsePages(' 1 - 2 , 2 ', 4)).toEqual([1, 2]);
    expect(parsePages('2-', 4)).toEqual([2, 3, 4]);
    expect(parsePages('-3', 5)).toEqual([1, 2, 3]);
  });

  it('clamps out-of-range pages and rejects nonsense', () => {
    expect(parsePages('3-99', 4)).toEqual([3, 4]);
    expect(() => parsePages('nope', 4)).toThrow(/not a valid page selection/);
    expect(() => parsePages('9', 4)).toThrow(/Page 9 is outside this PDF/);
  });
});
