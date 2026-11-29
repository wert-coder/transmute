import type { Category, Converter, Edge, Format, Matrix } from './types';
import { FORMATS, categoryFor, normalizeExt } from './formats';
import { optionsFor } from './options';
import { dataConverter } from './converters/data';
import { textConverter } from './converters/text';
import {
  docxReader,
  epubReader,
  rtfReader,
  toDocx,
  toEpub,
  toPdf,
} from './converters/office';
import {
  imageAvif,
  imageToPdf,
  imageTransform,
  pdfImages,
  pdfText,
  pdfToDocx,
} from './converters/pdf';
import { subtitleConverter } from './converters/subtitle';
import { audioConverter, videoConverter, videoToAudio } from './converters/media';

export const CONVERTERS: Converter[] = [
  imageTransform,
  imageAvif,
  imageToPdf,
  pdfText,
  pdfImages,
  pdfToDocx,
  textConverter,
  docxReader,
  epubReader,
  rtfReader,
  toDocx,
  toPdf,
  toEpub,
  dataConverter,
  subtitleConverter,
  audioConverter,
  videoConverter,
  videoToAudio,
];

function isAvailable(converter: Converter): boolean {
  if (!converter.available) return true;
  try {
    return converter.available();
  } catch {
    return false;
  }
}

function edgeKey(from: string, to: string): string {
  return `${from}->${to}`;
}

let cachedMatrix: Matrix | null = null;

export function buildMatrix(force = false): Matrix {
  if (cachedMatrix && !force) return cachedMatrix;
  const byKey = new Map<string, Edge>();
  const converters: Matrix['converters'] = [];

  for (const converter of CONVERTERS) {
    const available = isAvailable(converter);
    converters.push({
      id: converter.id,
      label: converter.label,
      engine: converter.engine,
      category: converter.category,
      from: converter.from,
      to: converter.to,
      available,
      unavailableReason: available ? undefined : converter.unavailableReason,
    });
    if (!available) continue;
    for (const rawFrom of converter.from) {
      const from = normalizeExt(rawFrom);
      for (const rawTo of converter.to) {
        const to = normalizeExt(rawTo);
        if (!from || !to || from === to) continue;
        const key = edgeKey(from, to);
        if (byKey.has(key)) continue;
        byKey.set(key, {
          from,
          to,
          converterId: converter.id,
          converterLabel: converter.label,
          engine: converter.engine,
          category: categoryFor(to),
          options: optionsFor(converter.options),
          available: true,
        });
      }
    }
  }

  const edges = [...byKey.values()].sort(
    (a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to),
  );
  cachedMatrix = {
    formats: FORMATS,
    edges,
    converters,
    generatedAt: new Date().toISOString(),
  };
  return cachedMatrix;
}

export function converterById(id: string): Converter | undefined {
  return CONVERTERS.find((converter) => converter.id === id);
}

export function edgeFor(from: string, to: string): Edge | undefined {
  const key = edgeKey(normalizeExt(from), normalizeExt(to));
  return buildMatrix().edges.find((edge) => edgeKey(edge.from, edge.to) === key);
}

export function targetsFor(from: string): Edge[] {
  const normalized = normalizeExt(from);
  return buildMatrix().edges.filter((edge) => edge.from === normalized);
}

export function sourcesFor(to: string): Edge[] {
  const normalized = normalizeExt(to);
  return buildMatrix().edges.filter((edge) => edge.to === normalized);
}

export function availableTargets(from: string): string[] {
  return [...new Set(targetsFor(from).map((edge) => edge.to))];
}

export function availableSources(to: string): string[] {
  return [...new Set(sourcesFor(to).map((edge) => edge.from))];
}

export function categoryOf(ext: string): Category {
  return categoryFor(ext);
}

export function formatByExt(ext: string): Format | undefined {
  const normalized = normalizeExt(ext);
  return buildMatrix().formats.find((format) => format.ext === normalized);
}

export function supportedSourceFormats(): Format[] {
  const sources = new Set(buildMatrix().edges.map((edge) => edge.from));
  return buildMatrix().formats.filter((format) => sources.has(format.ext));
}

export function supportedTargetFormats(): Format[] {
  const targets = new Set(buildMatrix().edges.map((edge) => edge.to));
  return buildMatrix().formats.filter((format) => targets.has(format.ext));
}

export function conversionCount(): number {
  return buildMatrix().edges.length;
}

export function formatPairCount(): { sources: number; targets: number } {
  return {
    sources: new Set(buildMatrix().edges.map((edge) => edge.from)).size,
    targets: new Set(buildMatrix().edges.map((edge) => edge.to)).size,
  };
}

export function matrixAsText(): string {
  const matrix = buildMatrix();
  const lines = [
    '# Transmute conversion matrix',
    '',
    `Generated: ${matrix.generatedAt}`,
    `Edges: ${matrix.edges.length}`,
    '',
    '> AVIF targets are feature-gated. The table assumes the browser can encode AVIF; the live app',
    '> hides those edges when it cannot. Other capability checks behave the same way.',
    '',
    '| From | To | Engine | Converter |',
    '| --- | --- | --- | --- |',
    ...matrix.edges.map(
      (edge) => `| ${edge.from} | ${edge.to} | ${edge.engine} | ${edge.converterLabel} |`,
    ),
  ];
  return lines.join('\n');
}
