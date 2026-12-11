import { describe, expect, it } from 'vitest';
import {
  buildXlsx,
  csvFromRows,
  delimiterChar,
  delimiterLabel,
  detectDelimiter,
  objectsFromRows,
  parseCsv,
  parseJson,
  parseXlsxFile,
  parseXml,
  parseYaml,
  rowsFromValue,
  rowsToHtml,
  rowsToMarkdown,
  serializeJson,
  serializeXml,
  serializeYaml,
  valueToMarkdown,
} from './lib/tables';

describe('table parsing and serialization', () => {
  it('maps delimiter names to characters and labels', () => {
    expect(delimiterChar('comma')).toBe(',');
    expect(delimiterChar('semicolon')).toBe(';');
    expect(delimiterChar('tab')).toBe('\t');
    expect(delimiterChar('pipe')).toBe('|');
    expect(delimiterLabel('tab')).toBe('tab');
    expect(delimiterLabel('unexpected')).toBe('comma');
  });

  it('detects common delimiters', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a\tb\tc\n1\t2\t3')).toBe('\t');
    expect(detectDelimiter('a|b|c\n1|2|3')).toBe('|');
  });

  it('parses quoted CSV values and writes them back', () => {
    const rows = parseCsv('name,note\n"alpha, one","line one\nline two"\nbeta,"said ""hello"""');
    expect(rows).toEqual([
      ['name', 'note'],
      ['alpha, one', 'line one\nline two'],
      ['beta', 'said "hello"'],
    ]);
    expect(csvFromRows(rows, ',')).toBe(
      'name,note\n"alpha, one","line one\nline two"\nbeta,"said ""hello"""',
    );
  });

  it('turns nested JSON into a dotted-column table', () => {
    const { rows, hasHeader } = rowsFromValue([
      { name: 'alpha', meta: { city: 'Example', code: '00000' }, tags: ['math', 'code'] },
      { name: 'beta', meta: { city: 'Other' } },
    ]);
    expect(hasHeader).toBe(true);
    expect(rows[0]).toEqual(['name', 'meta.city', 'meta.code', 'tags']);
    expect(rows[1]).toEqual(['alpha', 'Example', '00000', '["math","code"]']);
    expect(rows[2]).toEqual(['beta', 'Other', '', '']);
  });

  it('converts rows to objects with stable fallback headers', () => {
    expect(objectsFromRows([['', 'Score'], ['alpha', '42']], true)).toEqual([
      { column_1: 'alpha', Score: '42' },
    ]);
    expect(objectsFromRows([['alpha', '42']], false)).toEqual([
      { column_1: 'alpha', column_2: '42' },
    ]);
  });

  it('keeps every column when headers repeat', () => {
    expect(objectsFromRows([['name', 'name', 'name'], ['alpha', 'beta', 'gamma']], true)).toEqual([
      { name: 'alpha', name_2: 'beta', name_3: 'gamma' },
    ]);
  });

  it('escapes HTML and markdown table cells', () => {
    const html = rowsToHtml([['<b>Name</b>', 'Note'], ['alpha & beta', 'a|b']], true);
    expect(html).toContain('&lt;b&gt;Name&lt;/b&gt;');
    expect(html).toContain('alpha &amp; beta');
    const markdown = rowsToMarkdown([['Name', 'Note'], ['alpha', 'a|b\nc']], true);
    expect(markdown).toContain('a\\|b<br />c');
    expect(valueToMarkdown({ answer: 42 })).toContain('| answer |');
  });

  it('round-trips JSON, YAML and XML', async () => {
    const value = { book: { title: 'Transmute', pages: 3, tags: ['a', 'b'] } };
    const json = await serializeJson(value, true);
    expect(JSON.parse(json)).toEqual(value);
    expect(await parseJson(json)).toEqual(value);

    const yaml = await serializeYaml(value, true);
    expect(await parseYaml(yaml)).toEqual(value);

    const xml = await serializeXml(value, true);
    const parsed = (await parseXml(xml)) as { book: { title: string; pages: number } };
    expect(parsed.book.title).toBe('Transmute');
    expect(parsed.book.pages).toBe(3);
  });

  it('reports useful errors for invalid JSON and YAML', async () => {
    await expect(parseJson('{ nope')).rejects.toThrow(/not valid JSON/);
    await expect(parseYaml('key: [unclosed')).rejects.toThrow(/not valid YAML/);
  });

  it('round-trips an XLSX workbook', async () => {
    const blob = await buildXlsx([
      { name: 'Scores', rows: [['name', 'score'], ['alpha', 42], ['beta', 47]] },
      { name: 'Notes', rows: [['note'], ['keep it local']] },
    ]);
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const tables = await parseXlsxFile(blob);
    expect(tables.map((table) => table.name)).toEqual(['Scores', 'Notes']);
    expect(tables[0].rows[0]).toEqual(['name', 'score']);
    expect(tables[0].rows[1]).toEqual(['alpha', '42']);
    expect(tables[1].rows[1]).toEqual(['keep it local']);
  });
});
