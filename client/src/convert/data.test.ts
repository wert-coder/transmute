import { describe, expect, it } from 'vitest';
import { dataConverter } from './converters/data';
import { buildXlsx } from './lib/tables';
import { defaultOptions } from './options';

describe('data converter', () => {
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
