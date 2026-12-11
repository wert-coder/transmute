import { describe, expect, it } from 'vitest';
import { dataConverter } from './converters/data';
import { buildXlsx } from './lib/tables';
import { defaultOptions } from './options';

describe('data converter', () => {
  function csvContext(name: string, text: string, options = defaultOptions()) {
    return {
      file: new File([text], name, { type: 'text/csv' }),
      from: 'csv',
      to: 'json',
      options,
      onProgress: () => {},
      signal: new AbortController().signal,
      log: () => {},
    };
  }

  it('auto-detects the input delimiter by default', async () => {
    const context = csvContext('scores.csv', 'name;score\nalpha;42\nbeta;47\n');
    const result = await dataConverter.run(context);
    expect(JSON.parse(await result.blob.text())).toEqual([
      { name: 'alpha', score: '42' },
      { name: 'beta', score: '47' },
    ]);
  });

  it('honors an explicitly chosen input delimiter', async () => {
    const context = csvContext(
      'scores.csv',
      'name|score\nalpha|42\n',
      { ...defaultOptions(), delimiter: 'pipe' },
    );
    const result = await dataConverter.run(context);
    expect(JSON.parse(await result.blob.text())).toEqual([{ name: 'alpha', score: '42' }]);
  });

  it('rejects an empty YAML document instead of writing invalid JSON', async () => {
    const context = {
      file: new File([''], 'empty.yaml', { type: 'application/yaml' }),
      from: 'yaml',
      to: 'json',
      options: defaultOptions(),
      onProgress: () => {},
      signal: new AbortController().signal,
      log: () => {},
    };

    await expect(dataConverter.run(context)).rejects.toThrow(/YAML file is empty/i);
  });

  it('escapes worksheet names in multi-sheet HTML and Markdown exports', async () => {
    const name = '<img src=x onerror=alert(1)>';
    const workbook = await buildXlsx([
      { name, rows: [['first']] },
      { name: 'Second sheet', rows: [['second']] },
    ]);
    const file = new File([workbook], 'book.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const context = {
      file,
      from: 'xlsx',
      to: 'html',
      options: { ...defaultOptions(), allSheets: true },
      onProgress: () => {},
      signal: new AbortController().signal,
      log: () => {},
    };

    const html = await (await dataConverter.run(context)).blob.text();
    expect(html).not.toContain(name);
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');

    const markdown = await (
      await dataConverter.run({ ...context, to: 'md' })
    ).blob.text();
    expect(markdown).not.toContain(name);
    expect(markdown).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});
