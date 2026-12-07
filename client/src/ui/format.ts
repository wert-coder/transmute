import type { Category, Edge } from '../convert/types';
import { CATEGORIES, categoryFor, formatLabel } from '../convert/formats';
import { availableTargets } from '../convert/registry';

export const CATEGORY_ICON: Record<Category, string> = {
  image: 'image',
  document: 'file',
  data: 'table',
  audio: 'music',
  video: 'film',
  ebook: 'book',
  subtitle: 'caption',
};

const PREFERRED_TARGET: Record<string, string> = {
  png: 'jpg',
  jpg: 'png',
  jpeg: 'png',
  webp: 'png',
  avif: 'png',
  gif: 'png',
  tiff: 'png',
  bmp: 'png',
  svg: 'png',
  ico: 'png',
  heic: 'jpg',
  pdf: 'jpg',
  docx: 'pdf',
  html: 'pdf',
  md: 'html',
  txt: 'pdf',
  rtf: 'pdf',
  epub: 'pdf',
  csv: 'json',
  tsv: 'csv',
  json: 'csv',
  yaml: 'json',
  xml: 'json',
  xlsx: 'csv',
  mp3: 'wav',
  wav: 'mp3',
  ogg: 'mp3',
  flac: 'mp3',
  m4a: 'mp3',
  aac: 'mp3',
  opus: 'mp3',
  aiff: 'mp3',
  mp4: 'webm',
  webm: 'mp4',
  mov: 'mp4',
  mkv: 'mp4',
  avi: 'mp4',
  m4v: 'mp4',
  srt: 'vtt',
  vtt: 'srt',
  ass: 'srt',
};

export function defaultTargetFor(from: string): string {
  const targets = availableTargets(from);
  if (!targets.length) return '';
  const preferred = PREFERRED_TARGET[from];
  if (preferred && targets.includes(preferred)) return preferred;
  return targets[0];
}

export function categoryLabel(category: Category): string {
  return CATEGORIES[category].short;
}

export function targetLabel(ext: string): string {
  return formatLabel(ext);
}

export function groupedTargets(edges: Edge[]): Array<{ category: Category; edges: Edge[] }> {
  const groups = new Map<Category, Edge[]>();
  for (const edge of edges) {
    const category = categoryFor(edge.to);
    const bucket = groups.get(category) ?? [];
    bucket.push(edge);
    groups.set(category, bucket);
  }
  const order = Object.keys(CATEGORIES) as Category[];
  return order
    .filter((category) => groups.has(category))
    .map((category) => ({
      category,
      edges: (groups.get(category) ?? []).sort((a, b) =>
        formatLabel(a.to).localeCompare(formatLabel(b.to)),
      ),
    }));
}

export function canPreviewImage(mime: string): boolean {
  return [
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/bmp',
    'image/x-icon',
    'image/vnd.microsoft.icon',
    'image/svg+xml',
  ].includes(mime);
}

export function durationLabel(ms?: number): string {
  if (!ms) return '';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
}

export function dateStamp(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
