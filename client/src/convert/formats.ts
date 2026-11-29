import type { Category, Format } from './types';

export const CATEGORIES: Record<
  Category,
  { label: string; short: string; description: string }
> = {
  image: {
    label: 'Images',
    short: 'Image',
    description: 'Photos, graphics, icons and scans',
  },
  document: {
    label: 'Documents & PDF',
    short: 'Document',
    description: 'PDFs, Word files, markup and plain text',
  },
  data: {
    label: 'Data & spreadsheets',
    short: 'Data',
    description: 'CSV, JSON, YAML, XML and Excel',
  },
  audio: {
    label: 'Audio',
    short: 'Audio',
    description: 'Music, voice and sound effects',
  },
  video: {
    label: 'Video',
    short: 'Video',
    description: 'Clips, screen recordings and GIFs',
  },
  ebook: {
    label: 'Ebooks',
    short: 'Ebook',
    description: 'EPUB books and long-form reading',
  },
  subtitle: {
    label: 'Subtitles',
    short: 'Subtitle',
    description: 'SRT, WebVTT and ASS captions',
  },
};

const f = (
  ext: string,
  label: string,
  category: Category,
  mime: string,
  note?: string,
): Format => ({ ext, label, category, mime, note });

export const FORMATS: Format[] = [
  // Images
  f('png', 'PNG', 'image', 'image/png'),
  f('jpg', 'JPEG', 'image', 'image/jpeg'),
  f('webp', 'WebP', 'image', 'image/webp'),
  f('avif', 'AVIF', 'image', 'image/avif', 'Output depends on browser support'),
  f('gif', 'GIF', 'image', 'image/gif', 'Animated GIFs are flattened to one frame'),
  f('tiff', 'TIFF', 'image', 'image/tiff'),
  f('bmp', 'BMP', 'image', 'image/bmp'),
  f('svg', 'SVG', 'image', 'image/svg+xml', 'Vector input is rasterized'),
  f('ico', 'ICO', 'image', 'image/x-icon'),
  f('heic', 'HEIC', 'image', 'image/heic', 'Decoded with a lazily loaded engine'),

  // Documents
  f('pdf', 'PDF', 'document', 'application/pdf'),
  f('docx', 'Word', 'document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
  f('html', 'HTML', 'document', 'text/html'),
  f('md', 'Markdown', 'document', 'text/markdown'),
  f('txt', 'Plain text', 'document', 'text/plain'),
  f('rtf', 'Rich Text', 'document', 'application/rtf'),

  // Data
  f('csv', 'CSV', 'data', 'text/csv'),
  f('tsv', 'TSV', 'data', 'text/tab-separated-values'),
  f('json', 'JSON', 'data', 'application/json'),
  f('yaml', 'YAML', 'data', 'application/yaml'),
  f('xml', 'XML', 'data', 'application/xml'),
  f('xlsx', 'Excel', 'data', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),

  // Audio
  f('mp3', 'MP3', 'audio', 'audio/mpeg'),
  f('wav', 'WAV', 'audio', 'audio/wav'),
  f('ogg', 'OGG', 'audio', 'audio/ogg'),
  f('flac', 'FLAC', 'audio', 'audio/flac'),
  f('m4a', 'M4A', 'audio', 'audio/mp4'),
  f('aac', 'AAC', 'audio', 'audio/aac'),
  f('opus', 'Opus', 'audio', 'audio/opus'),
  f('aiff', 'AIFF', 'audio', 'audio/aiff'),

  // Video
  f('mp4', 'MP4', 'video', 'video/mp4'),
  f('webm', 'WebM', 'video', 'video/webm'),
  f('mov', 'MOV', 'video', 'video/quicktime'),
  f('mkv', 'MKV', 'video', 'video/x-matroska'),
  f('avi', 'AVI', 'video', 'video/x-msvideo'),
  f('m4v', 'M4V', 'video', 'video/x-m4v'),

  // Ebooks & subtitles
  f('epub', 'EPUB', 'ebook', 'application/epub+zip'),
  f('srt', 'SubRip', 'subtitle', 'application/x-subrip'),
  f('vtt', 'WebVTT', 'subtitle', 'text/vtt'),
  f('ass', 'ASS', 'subtitle', 'text/x-ssa'),
];

const BY_EXT = new Map(FORMATS.map((format) => [format.ext, format]));

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/tiff': 'tiff',
  'image/bmp': 'bmp',
  'image/x-ms-bmp': 'bmp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/heic': 'heic',
  'image/heif': 'heic',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/html': 'html',
  'text/markdown': 'md',
  'text/plain': 'txt',
  'application/rtf': 'rtf',
  'text/rtf': 'rtf',
  'text/csv': 'csv',
  'application/csv': 'csv',
  'text/tab-separated-values': 'tsv',
  'application/json': 'json',
  'application/x-yaml': 'yaml',
  'text/yaml': 'yaml',
  'application/yaml': 'yaml',
  'application/xml': 'xml',
  'text/xml': 'xml',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/opus': 'opus',
  'audio/aiff': 'aiff',
  'audio/x-aiff': 'aiff',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
  'video/x-msvideo': 'avi',
  'video/x-m4v': 'm4v',
  'application/epub+zip': 'epub',
  'application/x-subrip': 'srt',
  'text/vtt': 'vtt',
  'text/x-ssa': 'ass',
};

const ALIASES: Record<string, string> = {
  jpeg: 'jpg',
  jpe: 'jpg',
  jfif: 'jpg',
  tif: 'tiff',
  yml: 'yaml',
  htm: 'html',
  markdown: 'md',
  text: 'txt',
  mpeg: 'mp4',
  mpg: 'mp4',
  m4v: 'm4v',
  'xls': 'xlsx',
  'doc': 'docx',
  'wave': 'wav',
  'oga': 'ogg',
};

export function normalizeExt(input: string): string {
  const ext = input.toLowerCase().replace(/^\./, '').trim();
  return ALIASES[ext] || ext;
}

export function extFromFilename(name: string): string {
  const clean = name.split(/[?#]/)[0];
  const dot = clean.lastIndexOf('.');
  if (dot < 0 || dot === clean.length - 1) return '';
  return normalizeExt(clean.slice(dot + 1));
}

export function extForFile(file: File): string {
  const fromName = extFromFilename(file.name);
  if (fromName && BY_EXT.has(fromName)) return fromName;
  const mime = (file.type || '').toLowerCase();
  if (MIME_TO_EXT[mime]) return MIME_TO_EXT[mime];
  if (mime.startsWith('image/')) return normalizeExt(mime.slice(6).replace('svg+xml', 'svg'));
  if (mime.startsWith('audio/')) return normalizeExt(mime.slice(6));
  if (mime.startsWith('video/')) return normalizeExt(mime.slice(6));
  return fromName;
}

export function formatFor(ext: string): Format | undefined {
  return BY_EXT.get(normalizeExt(ext));
}

export function formatLabel(ext: string): string {
  return formatFor(ext)?.label || ext.toUpperCase();
}

export function categoryFor(ext: string): Category {
  return formatFor(ext)?.category || 'document';
}

export function isKnownFormat(ext: string): boolean {
  return BY_EXT.has(normalizeExt(ext));
}

export function readableFormats(): Format[] {
  return FORMATS;
}

export const MIME_BY_EXT: Record<string, string> = Object.fromEntries(
  FORMATS.map((format) => [format.ext, format.mime]),
);

export const CATEGORY_ORDER: Category[] = [
  'image',
  'document',
  'data',
  'ebook',
  'subtitle',
  'audio',
  'video',
];
