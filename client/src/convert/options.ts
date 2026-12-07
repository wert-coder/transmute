import type { OptionDef, OptionValues } from './types';

export const OPTIONS: Record<string, OptionDef> = {
  imageQuality: {
    key: 'imageQuality',
    label: 'Image quality',
    group: 'Images',
    type: 'select',
    default: 'balanced',
    choices: [
      { value: 'high', label: 'High', hint: 'Larger file, best detail' },
      { value: 'balanced', label: 'Balanced', hint: 'Recommended' },
      { value: 'small', label: 'Small', hint: 'Smallest file' },
    ],
    help: 'JPEG/WebP/AVIF quality. PNG is always lossless.',
  },
  maxWidth: {
    key: 'maxWidth',
    label: 'Maximum width',
    group: 'Images',
    type: 'number',
    default: 0,
    min: 0,
    max: 12000,
    step: 100,
    unit: 'px',
    placeholder: 'Original',
    help: 'Downscale wide images. 0 keeps the original size.',
  },
  background: {
    key: 'background',
    label: 'Flatten transparency',
    group: 'Images',
    type: 'select',
    default: 'white',
    choices: [
      { value: 'white', label: 'White' },
      { value: 'black', label: 'Black' },
    ],
    help: 'Used when the target format has no alpha channel (JPEG, BMP).',
  },
  pdfDpi: {
    key: 'pdfDpi',
    label: 'Render resolution',
    group: 'Documents',
    type: 'select',
    default: '150',
    choices: [
      { value: '96', label: '96 DPI', hint: 'Screen' },
      { value: '150', label: '150 DPI', hint: 'Recommended' },
      { value: '300', label: '300 DPI', hint: 'Print, large' },
    ],
    help: 'Higher DPI makes sharper page images and much larger files.',
  },
  pages: {
    key: 'pages',
    label: 'Pages',
    group: 'Documents',
    type: 'text',
    default: '',
    placeholder: 'All pages, or 1-3,5',
    help: 'Leave blank for every page. Ranges are inclusive.',
  },
  pdfPassword: {
    key: 'pdfPassword',
    label: 'PDF password',
    group: 'Documents',
    type: 'text',
    secret: true,
    default: '',
    placeholder: 'Optional',
    help: 'Only for reading password-protected PDFs.',
  },
  pageSize: {
    key: 'pageSize',
    label: 'Page size',
    group: 'Documents',
    type: 'select',
    default: 'a4',
    choices: [
      { value: 'a4', label: 'A4' },
      { value: 'letter', label: 'US Letter' },
    ],
  },
  imagePageSize: {
    key: 'imagePageSize',
    label: 'Page size',
    group: 'Documents',
    type: 'select',
    default: 'fit',
    choices: [
      { value: 'fit', label: 'Fit image', hint: 'One page per image' },
      { value: 'a4', label: 'A4' },
      { value: 'letter', label: 'US Letter' },
    ],
    help: 'Fit sizes each PDF page to its image, plus the chosen margin.',
  },
  orientation: {
    key: 'orientation',
    label: 'Orientation',
    group: 'Documents',
    type: 'select',
    default: 'auto',
    choices: [
      { value: 'auto', label: 'Auto' },
      { value: 'portrait', label: 'Portrait' },
      { value: 'landscape', label: 'Landscape' },
    ],
  },
  margin: {
    key: 'margin',
    label: 'Margins',
    group: 'Documents',
    type: 'select',
    default: 'normal',
    choices: [
      { value: 'none', label: 'None' },
      { value: 'narrow', label: 'Narrow' },
      { value: 'normal', label: 'Normal' },
      { value: 'wide', label: 'Wide' },
    ],
  },
  pdfQuality: {
    key: 'pdfQuality',
    label: 'PDF quality',
    group: 'Documents',
    type: 'select',
    default: 'balanced',
    choices: [
      { value: 'high', label: 'High', hint: 'Sharper, larger' },
      { value: 'balanced', label: 'Balanced', hint: 'Recommended' },
      { value: 'small', label: 'Small', hint: 'Compact' },
    ],
    help: 'PDFs made from HTML are rendered as page images.',
  },
  delimiter: {
    key: 'delimiter',
    label: 'CSV delimiter',
    group: 'Data',
    type: 'select',
    default: 'auto',
    choices: [
      { value: 'auto', label: 'Detect automatically' },
      { value: 'comma', label: 'Comma' },
      { value: 'semicolon', label: 'Semicolon' },
      { value: 'tab', label: 'Tab' },
      { value: 'pipe', label: 'Pipe' },
    ],
    help: 'Used when reading and writing CSV. Auto detects the input separator and writes commas.',
  },
  headerRow: {
    key: 'headerRow',
    label: 'First row is a header',
    group: 'Data',
    type: 'toggle',
    default: true,
    help: 'Uses the first row as field names when converting to JSON/YAML/XML.',
  },
  allSheets: {
    key: 'allSheets',
    label: 'All sheets',
    group: 'Data',
    type: 'toggle',
    default: false,
    help: 'Exports every worksheet (as a zip when needed).',
  },
  sheetName: {
    key: 'sheetName',
    label: 'Sheet',
    group: 'Data',
    type: 'text',
    default: '',
    placeholder: 'First sheet',
    help: 'Optional worksheet name for Excel input.',
  },
  pretty: {
    key: 'pretty',
    label: 'Pretty-print output',
    group: 'Data',
    type: 'toggle',
    default: true,
    help: 'Indented JSON, YAML and XML.',
  },
  mediaQuality: {
    key: 'mediaQuality',
    label: 'Quality',
    group: 'Media',
    type: 'select',
    default: 'balanced',
    choices: [
      { value: 'high', label: 'High', hint: 'Larger file' },
      { value: 'balanced', label: 'Balanced', hint: 'Recommended' },
      { value: 'small', label: 'Small', hint: 'Compact' },
    ],
    help: 'Video CRF / audio bitrate preset.',
  },
  resolution: {
    key: 'resolution',
    label: 'Resolution',
    group: 'Media',
    type: 'select',
    default: 'original',
    choices: [
      { value: 'original', label: 'Original' },
      { value: '1080', label: '1080p' },
      { value: '720', label: '720p' },
      { value: '480', label: '480p' },
    ],
  },
  gifFps: {
    key: 'gifFps',
    label: 'GIF frame rate',
    group: 'Media',
    type: 'select',
    default: '15',
    choices: [
      { value: '10', label: '10 fps' },
      { value: '15', label: '15 fps' },
      { value: '24', label: '24 fps' },
    ],
  },
  audioBitrate: {
    key: 'audioBitrate',
    label: 'Audio bitrate',
    group: 'Media',
    type: 'select',
    default: '192',
    choices: [
      { value: '320', label: '320 kbps' },
      { value: '192', label: '192 kbps' },
      { value: '128', label: '128 kbps' },
    ],
  },
};

export const OPTION_GROUP_ORDER = ['Images', 'Documents', 'Data', 'Media'];

export function optionsFor(keys: string[]): OptionDef[] {
  const seen = new Set<string>();
  const result: OptionDef[] = [];
  for (const key of keys) {
    if (seen.has(key)) continue;
    const option = OPTIONS[key];
    if (!option) continue;
    seen.add(key);
    result.push(option);
  }
  return result.sort(
    (a, b) => OPTION_GROUP_ORDER.indexOf(a.group) - OPTION_GROUP_ORDER.indexOf(b.group),
  );
}

export function defaultOptions(): OptionValues {
  return Object.fromEntries(
    Object.values(OPTIONS).map((option) => [option.key, option.default]),
  );
}

export function optionValue(
  options: OptionValues,
  key: string,
): string | number | boolean {
  return options[key] ?? OPTIONS[key]?.default ?? '';
}

export function numericOption(options: OptionValues, key: string): number {
  const value = Number(optionValue(options, key));
  return Number.isFinite(value) ? value : 0;
}

export function stringOption(options: OptionValues, key: string): string {
  return String(optionValue(options, key) ?? '');
}

export function boolOption(options: OptionValues, key: string): boolean {
  return Boolean(optionValue(options, key));
}
