import type { ConvertContext } from '../types';
import { boolOption, stringOption } from '../options';
import { escapeHtml, replaceExtension, readTextSmart, zipBlob } from '../lib/files';
import { wrapHtmlDocument } from '../lib/html';
import {
  TAB,
  buildXlsx,
  csvFromRows,
  delimiterChar,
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
  valueToHtml,
  valueToMarkdown,
  type Table,
} from '../lib/tables';

const FROM = ['csv', 'tsv', 'json', 'yaml', 'xml', 'xlsx'];
const TO = ['csv', 'tsv', 'json', 'yaml', 'xml', 'xlsx', 'html', 'md'];

function safeSheetName(name: string, index: number): string {
  return (name || `sheet-${index + 1}`).replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
}

function tablesAsValue(tables: Table[], headerRow: boolean): unknown {
  if (tables.length === 1) {
    return headerRow ? objectsFromRows(tables[0].rows, true) : tables[0].rows;
  }
  return Object.fromEntries(
    tables.map((table) => [table.name, headerRow ? objectsFromRows(table.rows, true) : table.rows]),
  );
}

export const dataConverter = {
  id: 'data-transform',
  label: 'Tabular data',
  engine: 'Browser',
  category: 'data' as const,
  from: FROM,
  to: TO,
  options: ['delimiter', 'headerRow', 'allSheets', 'sheetName', 'pretty'],
  async run(ctx: ConvertContext) {
    const { file, from, to, options, onProgress, signal } = ctx;
    const notes: string[] = [];
    onProgress(0.05);

    let tables: Table[] = [];
    let value: unknown;
    let isTable = false;

    if (from === 'xlsx') {
      const allSheets = boolOption(options, 'allSheets');
      const sheetName = stringOption(options, 'sheetName');
      tables = await parseXlsxFile(file, allSheets ? '' : sheetName || undefined);
      if (!allSheets && tables.length > 1) {
        tables = tables.slice(0, 1);
        notes.push('Only the first sheet was read. Turn on "All sheets" to include the rest.');
      }
      isTable = true;
    } else {
      const text = await readTextSmart(file);
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      if (from === 'csv' || from === 'tsv') {
        const chosen = stringOption(options, 'delimiter');
        const delimiter =
          from === 'tsv'
            ? TAB
            : chosen && chosen !== 'auto'
              ? delimiterChar(chosen)
              : detectDelimiter(text);
        const rows = parseCsv(text, delimiter);
        if (!rows.length) throw new Error('This file contains no rows.');
        tables = [{ name: 'Sheet1', rows }];
        isTable = true;
      } else if (from === 'json') {
        value = await parseJson(text);
      } else if (from === 'yaml') {
        value = await parseYaml(text);
      } else if (from === 'xml') {
        value = await parseXml(text);
        notes.push('XML conversion normalizes the tree; attributes use the @ prefix.');
      } else {
        throw new Error(`Unsupported data input: ${from}`);
      }
    }

    onProgress(0.45);
    const headerRow = boolOption(options, 'headerRow');
    const pretty = boolOption(options, 'pretty');
    const base = file.name.replace(/\.[^.]+$/, '') || 'data';

    if (to === 'xlsx') {
      const workbookTables = isTable
        ? tables
        : (() => {
            const { rows } = rowsFromValue(value);
            return [{ name: 'Sheet1', rows }];
          })();
      const blob = await buildXlsx(workbookTables);
      onProgress(1);
      return { blob, filename: replaceExtension(file.name, 'xlsx'), notes };
    }

    if (to === 'csv' || to === 'tsv') {
      const delimiter = to === 'tsv' ? TAB : delimiterChar(stringOption(options, 'delimiter'));
      if (isTable) {
        if (tables.length > 1) {
          const entries = tables.map((table) => ({
            name: `${safeSheetName(table.name, 0)}.${to}`,
            data: csvFromRows(table.rows, delimiter),
          }));
          onProgress(1);
          return {
            blob: zipBlob(entries),
            filename: `${base}-sheets.zip`,
            notes: [...notes, `${tables.length} sheets exported as separate ${to.toUpperCase()} files.`],
          };
        }
        onProgress(1);
        return {
          blob: new Blob([csvFromRows(tables[0].rows, delimiter)], {
            type: to === 'tsv' ? 'text/tab-separated-values' : 'text/csv',
          }),
          filename: replaceExtension(file.name, to),
          notes,
        };
      }
      const { rows } = rowsFromValue(value);
      if (!rows.length) throw new Error('This value is empty; there are no rows for a CSV.');
      notes.push('Nested values were flattened into dotted columns.');
      onProgress(1);
      return {
        blob: new Blob([csvFromRows(rows, delimiter)], {
          type: to === 'tsv' ? 'text/tab-separated-values' : 'text/csv',
        }),
        filename: replaceExtension(file.name, to),
        notes,
      };
    }

    if (to === 'json' || to === 'yaml' || to === 'xml') {
      const outputValue = isTable ? tablesAsValue(tables, headerRow) : value;
      let text: string;
      if (to === 'json') text = await serializeJson(outputValue, pretty);
      else if (to === 'yaml') text = await serializeYaml(outputValue, pretty);
      else text = await serializeXml(outputValue, pretty);
      onProgress(1);
      return {
        blob: new Blob([text], { type: to === 'json' ? 'application/json' : to === 'yaml' ? 'text/yaml' : 'application/xml' }),
        filename: replaceExtension(file.name, to),
        notes,
      };
    }

    if (to === 'html' || to === 'md') {
      if (isTable) {
        if (tables.length > 1) {
          const body = tables
            .map(
              (table) =>
                `<h2>${escapeHtml(table.name)}</h2>${rowsToHtml(table.rows, headerRow)}`,
            )
            .join('\n');
          const markdown = tables
            .map((table) => `## ${escapeHtml(table.name)}\n\n${rowsToMarkdown(table.rows, headerRow)}`)
            .join('\n\n');
          onProgress(1);
          return {
            blob: new Blob(
              [to === 'html' ? wrapHtmlDocument(body, base) : markdown],
              { type: to === 'html' ? 'text/html' : 'text/markdown' },
            ),
            filename: replaceExtension(file.name, to),
            notes,
          };
        }
        const body = rowsToHtml(tables[0].rows, headerRow);
        const markdown = rowsToMarkdown(tables[0].rows, headerRow);
        onProgress(1);
        return {
          blob: new Blob(
            [to === 'html' ? wrapHtmlDocument(body, base) : markdown],
            { type: to === 'html' ? 'text/html' : 'text/markdown' },
          ),
          filename: replaceExtension(file.name, to),
          notes,
        };
      }
      const body = valueToHtml(value);
      const markdown = valueToMarkdown(value);
      onProgress(1);
      return {
        blob: new Blob(
          [to === 'html' ? wrapHtmlDocument(body, base) : markdown],
          { type: to === 'html' ? 'text/html' : 'text/markdown' },
        ),
        filename: replaceExtension(file.name, to),
        notes,
      };
    }

    throw new Error(`Unsupported data target: ${to}`);
  },
};
