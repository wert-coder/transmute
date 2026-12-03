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
    const rows = parseCsv('name,note\n"Ada, A.","line one\nline two"\nGrace,"said ""hello"""');
    expect(rows).toEqual([
      ['name', 'note'],
      ['Ada, A.', 'line one\nline two'],
      ['Grace', 'said "hello"'],
    ]);
    expect(csvFromRows(rows, ',')).toBe(
      'name,note\n"Ada, A.","line one\nline two"\nGrace,"said ""hello"""',
    );
  });

  it('turns nested JSON into a dotted-column table', () => {
    const { rows, hasHeader } = rowsFromValue([
      { name: 'Ada', address: { city: 'London', zip: 'N1' }, tags: ['math', 'code'] },
      { name: 'Grace', address: { city: 'Arlington' } },
    ]);
    expect(hasHeader).toBe(true);
    expect(rows[0]).toEqual(['name', 'address.city', 'address.zip', 'tags']);
    expect(rows[1]).toEqual(['Ada', 'London', 'N1', '["math","code"]']);
    expect(rows[2]).toEqual(['Grace', 'Arlington', '', '']);
  });

  it('converts rows to objects with stable fallback headers', () => {
    expect(objectsFromRows([['', 'Score'], ['Ada', '42']], true)).toEqual([
      { column_1: 'Ada', Score: '42' },
    ]);
    expect(objectsFromRows([['Ada', '42']], false)).toEqual([
      { column_1: 'Ada', column_2: '42' },
    ]);
  });

  it('keeps every column when headers repeat', () => {
    expect(objectsFromRows([['name', 'name', 'name'], ['Ada', 'Lovelace', 'mathematician']], true)).toEqual([
      { name: 'Ada', name_2: 'Lovelace', name_3: 'mathematician' },
    ]);
  });

  it('escapes HTML and markdown table cells', () => {
    const html = rowsToHtml([['<b>Name</b>', 'Note'], ['Ada & Grace', 'a|b']], true);
    expect(html).toContain('&lt;b&gt;Name&lt;/b&gt;');
    expect(html).toContain('Ada &amp; Grace');
    const markdown = rowsToMarkdown([['Name', 'Note'], ['Ada', 'a|b\nc']], true);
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
      { name: 'Scores', rows: [['name', 'score'], ['Ada', 42], ['Grace', 47]] },
      { name: 'Notes', rows: [['note'], ['keep it local']] },
    ]);
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const tables = await parseXlsxFile(blob);
    expect(tables.map((table) => table.name)).toEqual(['Scores', 'Notes']);
    expect(tables[0].rows[0]).toEqual(['name', 'score']);
    expect(tables[0].rows[1]).toEqual(['Ada', '42']);
    expect(tables[1].rows[1]).toEqual(['keep it local']);
  });
});
