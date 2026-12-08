import Papa from 'papaparse';
import { escapeHtml } from './files';

export const NL = String.fromCharCode(10);
export const TAB = String.fromCharCode(9);

export type Cell = string | number | boolean | null | undefined;
export type Row = Cell[];

export interface Table {
  name: string;
  rows: Row[];
}

export function delimiterChar(name: string): string {
  switch (name) {
    case 'semicolon':
      return ';';
    case 'tab':
      return TAB;
    case 'pipe':
      return '|';
    default:
      return ',';
  }
}

export function delimiterLabel(name: string): string {
  switch (name) {
    case 'semicolon':
      return 'semicolon';
    case 'tab':
      return 'tab';
    case 'pipe':
      return 'pipe';
    default:
      return 'comma';
  }
}

export function detectDelimiter(text: string): string {
  const result = Papa.parse<string[]>(text, {
    preview: 5,
    delimitersToGuess: [',', ';', TAB, '|'],
    skipEmptyLines: 'greedy',
  });
  return result.meta.delimiter || ',';
}

export function parseCsv(text: string, delimiter?: string): Row[] {
  const result = Papa.parse<string[]>(text, {
    delimiter,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
  });
  return (result.data as unknown[][]).map((row) => row.map((cell) => String(cell ?? '')));
}

export function csvFromRows(rows: Row[], delimiter: string): string {
  return Papa.unparse(rows, { delimiter, newline: NL });
}

export function cellText(value: Cell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function flattenObject(value: unknown, prefix = '', out: Record<string, Cell> = {}): Record<string, Cell> {
  if (Array.isArray(value)) {
    out[prefix || 'value'] = JSON.stringify(value);
  } else if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (nested && typeof nested === 'object') flattenObject(nested, path, out);
      else out[path] = nested as Cell;
    }
  } else {
    out[prefix || 'value'] = value as Cell;
  }
  return out;
}

export function rowsFromValue(value: unknown): { rows: Row[]; hasHeader: boolean } {
  if (Array.isArray(value)) {
    if (!value.length) return { rows: [], hasHeader: false };
    if (value.every((row) => Array.isArray(row))) {
      return {
        rows: value.map((row) => (row as unknown[]).map((cell) => cellText(cell as Cell))),
        hasHeader: false,
      };
    }
    const objects = value.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? flattenObject(item)
        : { value: cellText(item as Cell) },
    );
    const keys: string[] = [];
    for (const object of objects) {
      for (const key of Object.keys(object)) {
        if (!keys.includes(key)) keys.push(key);
      }
    }
    const header = keys.length ? keys : ['value'];
    return {
      rows: [header, ...objects.map((object) => header.map((key) => cellText(object[key] ?? '')))],
      hasHeader: true,
    };
  }
  if (value && typeof value === 'object') {
    const flat = flattenObject(value);
    const keys = Object.keys(flat);
    return {
      rows: [keys, keys.map((key) => cellText(flat[key]))],
      hasHeader: true,
    };
  }
  return { rows: [['value'], [cellText(value as Cell)]], hasHeader: true };
}

export function objectsFromRows(rows: Row[], hasHeader: boolean): Record<string, string>[] {
  if (!rows.length) return [];
  const used = new Set<string>();
  const uniqueKey = (base: string): string => {
    let key = base;
    let counter = 2;
    while (used.has(key)) key = `${base}_${counter++}`;
    used.add(key);
    return key;
  };
  const header = hasHeader
    ? rows[0].map((cell, index) => {
        const text = cellText(cell).trim();
        return uniqueKey(text || `column_${index + 1}`);
      })
    : rows[0].map((_, index) => uniqueKey(`column_${index + 1}`));
  const body = hasHeader ? rows.slice(1) : rows;
  return body.map((row) => {
    const object: Record<string, string> = {};
    header.forEach((key, index) => {
      object[key] = cellText(row[index]);
    });
    return object;
  });
}

export function normalizeTables(tables: Table[]): Table[] {
  return tables.map((table, index) => ({
    name: (table.name || `Sheet${index + 1}`).slice(0, 31),
    rows: table.rows,
  }));
}

export async function parseJson(text: string): Promise<unknown> {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(
      `This is not valid JSON: ${(error as Error).message.split(NL)[0]}`,
    );
  }
}

export async function parseYaml(text: string): Promise<unknown> {
  const yaml = await import('js-yaml');
  let value: unknown;
  try {
    value = yaml.load(text);
  } catch (error) {
    throw new Error(`This is not valid YAML: ${(error as Error).message.split(NL)[0]}`);
  }
  if (value === undefined) {
    throw new Error('This YAML file is empty. Add at least one value or document.');
  }
  return value;
}

export async function parseXml(text: string): Promise<unknown> {
  const { XMLParser } = await import('fast-xml-parser');
  try {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      textNodeName: '#text',
      trimValues: true,
      parseTagValue: true,
      parseAttributeValue: true,
    });
    return parser.parse(text);
  } catch (error) {
    throw new Error(`This is not valid XML: ${(error as Error).message.split(NL)[0]}`);
  }
}

export async function serializeJson(value: unknown, pretty: boolean): Promise<string> {
  return JSON.stringify(value, null, pretty ? 2 : 0);
}

export async function serializeYaml(value: unknown, pretty: boolean): Promise<string> {
  const yaml = await import('js-yaml');
  return yaml.dump(value, {
    lineWidth: pretty ? 100 : -1,
    noRefs: true,
    indent: 2,
  });
}

export async function serializeXml(value: unknown, pretty: boolean): Promise<string> {
  const { XMLBuilder } = await import('fast-xml-parser');
  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
    format: pretty,
    indentBy: '  ',
    suppressEmptyNode: true,
  });
  let root = value;
  const isSingleRoot =
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value as object).length === 1;
  if (!isSingleRoot) root = { root: value };
  return `<?xml version="1.0" encoding="UTF-8"?>${NL}${builder.build(root)}`;
}

export async function parseXlsxFile(file: Blob, sheetName?: string): Promise<Table[]> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
  const names = workbook.SheetNames;
  const wanted = sheetName?.trim()
    ? names.filter((name) => name.toLowerCase() === sheetName.trim().toLowerCase())
    : names;
  if (!wanted.length) {
    throw new Error(`No sheet named "${sheetName}" was found. Sheets: ${names.join(', ')}`);
  }
  return wanted.map((name) => {
    const sheet = workbook.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
      blankrows: false,
    });
    return {
      name,
      rows: rows.map((row) => (Array.isArray(row) ? row.map((cell) => cellText(cell as Cell)) : [])),
    };
  });
}

export async function buildXlsx(tables: Table[]): Promise<Blob> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  for (const table of normalizeTables(tables)) {
    const sheet = XLSX.utils.aoa_to_sheet(table.rows);
    XLSX.utils.book_append_sheet(workbook, sheet, table.name || 'Sheet1');
  }
  const data = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  return new Blob([data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function rowsToHtml(rows: Row[], hasHeader: boolean): string {
  if (!rows.length) return '<p>Empty table.</p>';
  const headerRow = hasHeader ? rows[0] : null;
  const bodyRows = hasHeader ? rows.slice(1) : rows;
  const head = headerRow
    ? `<thead><tr>${headerRow.map((cell) => `<th>${escapeHtml(cellText(cell))}</th>`).join('')}</tr></thead>`
    : '';
  const body = bodyRows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cellText(cell))}</td>`).join('')}</tr>`,
    )
    .join('');
  return `<table>${head}<tbody>${body}</tbody></table>`;
}

export function rowsToMarkdown(rows: Row[], hasHeader: boolean): string {
  if (!rows.length) return '_Empty table._';
  const header = hasHeader ? rows[0] : rows[0].map((_, index) => `Column ${index + 1}`);
  const body = hasHeader ? rows.slice(1) : rows;
  const escapeCell = (cell: Cell) => cellText(cell).replaceAll('|', '\\|').replaceAll(NL, '<br />');
  const lines = [
    `| ${header.map(escapeCell).join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...body.map((row) => `| ${row.map(escapeCell).join(' | ')} |`),
  ];
  return lines.join(NL);
}

export function valueToHtml(value: unknown): string {
  const { rows, hasHeader } = rowsFromValue(value);
  if (!rows.length) return '<p>Empty value.</p>';
  return rowsToHtml(rows, hasHeader);
}

export function valueToMarkdown(value: unknown): string {
  const { rows, hasHeader } = rowsFromValue(value);
  if (!rows.length) return '_Empty value._';
  return rowsToMarkdown(rows, hasHeader);
}
