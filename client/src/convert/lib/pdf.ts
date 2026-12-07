import { assertNotAborted, ConversionError } from '../errors';

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

async function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([module, worker]) => {
      module.GlobalWorkerOptions.workerSrc = worker.default;
      return module;
    });
  }
  return pdfjsPromise;
}

function assetBase(): string {
  return `${import.meta.env.BASE_URL}pdfjs/`;
}

export interface PdfOpenOptions {
  password?: string;
}

async function openPdf(file: Blob, options: PdfOpenOptions = {}) {
  const pdfjs = await getPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({
    data,
    password: options.password || undefined,
    cMapUrl: `${assetBase()}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assetBase()}standard_fonts/`,
    wasmUrl: `${assetBase()}wasm/`,
    iccUrl: `${assetBase()}iccs/`,
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    return { doc, destroy: () => task.destroy() };
  } catch (error) {
    await task.destroy().catch(() => undefined);
    throw error;
  }
}

export function parsePages(spec: string, total: number): number[] {
  const trimmed = spec.trim();
  if (!trimmed) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  const pages = new Set<number>();
  for (const part of trimmed.split(',')) {
    const value = part.trim();
    const single = value.match(/^(\d+)$/);
    const range = value.match(/^(\d*)\s*-\s*(\d*)$/);
    if (!single && (!range || (!range[1] && !range[2]))) {
      throw new Error(`"${value}" is not a valid page selection. Use 1-3,5.`);
    }
    let start = single ? Number(single[1]) : range?.[1] ? Number(range[1]) : 1;
    let end = single ? start : range?.[2] ? Number(range[2]) : total;
    if (single && (start < 1 || start > total)) {
      throw new Error(
        `Page ${start} is outside this PDF (which has ${total} page${total === 1 ? '' : 's'}).`,
      );
    }
    if (start > end) [start, end] = [end, start];
    // Clamp before iterating so an out-of-range request such as 1-999999999
    // cannot lock up the tab.
    const first = Math.max(1, start);
    const last = Math.min(total, end);
    for (let page = first; page <= last; page += 1) pages.add(page);
  }
  if (!pages.size) throw new Error(`No pages matched "${trimmed}". This PDF has ${total} pages.`);
  return [...pages].sort((a, b) => a - b);
}

export interface PdfTextResult {
  text: string;
  pageCount: number;
  pagesRead: number;
  notes: string[];
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL: boolean;
}

export async function extractPdfText(
  file: Blob,
  options: PdfOpenOptions & { pages?: string; onProgress?: (value: number) => void; signal?: AbortSignal } = {},
): Promise<PdfTextResult> {
  const { doc, destroy } = await openPdf(file, options);
  try {
    const pageCount = doc.numPages;
    const indices = parsePages(options.pages || '', pageCount);
    const chunks: string[] = [];
    let emptyPages = 0;

    for (let i = 0; i < indices.length; i += 1) {
      if (options.signal) assertNotAborted(options.signal);
      const page = await doc.getPage(indices[i]);
      try {
        const content = await page.getTextContent();
        const items: TextItemLike[] = [];
        for (const item of content.items) {
          if ('str' in item && typeof item.str === 'string') {
            items.push({
              str: item.str,
              transform: item.transform,
              width: item.width,
              height: item.height,
              hasEOL: item.hasEOL,
            });
          }
        }
        const lines = new Map<number, TextItemLike[]>();
        for (const item of items) {
          const y = Math.round((item.transform?.[5] ?? 0) * 2) / 2;
          const bucket = lines.get(y) ?? [];
          bucket.push(item);
          lines.set(y, bucket);
        }
        const ordered = [...lines.entries()].sort((a, b) => b[0] - a[0]);
        const heights = items.map((item) => item.height).filter((height) => height > 0).sort((a, b) => a - b);
        const medianHeight = heights[Math.floor(heights.length / 2)] || 10;
        let pageText = '';
        let previousY: number | null = null;
        for (const [y, lineItems] of ordered) {
          lineItems.sort((a, b) => (a.transform?.[4] ?? 0) - (b.transform?.[4] ?? 0));
          let line = '';
          let previousEnd = 0;
          for (const item of lineItems) {
            const x = item.transform?.[4] ?? 0;
            if (line && x - previousEnd > item.height * 0.18) line += ' ';
            line += item.str;
            previousEnd = x + (item.width || 0);
          }
          line = line.replace(/\s+/g, ' ').trim();
          if (!line) continue;
          if (previousY !== null && previousY - y > medianHeight * 1.9) pageText += '\n';
          pageText += `${line}\n`;
          previousY = y;
        }
        if (!pageText.trim()) emptyPages += 1;
        chunks.push(pageText.trim());
      } finally {
        page.cleanup();
      }
      options.onProgress?.((i + 1) / indices.length);
    }

    const notes: string[] = [];
    if (emptyPages === indices.length) {
      notes.push('No selectable text was found. This PDF is probably a scan; OCR is not included.');
    } else if (emptyPages > 0) {
      notes.push(`${emptyPages} selected page${emptyPages === 1 ? '' : 's'} had no selectable text.`);
    }
    return {
      text: chunks.join('\n\n'),
      pageCount,
      pagesRead: indices.length,
      notes,
    };
  } finally {
    await destroy().catch(() => undefined);
  }
}

export interface RenderedPage {
  name: string;
  bytes: Uint8Array;
  mime: string;
}

export async function renderPdfPages(
  file: Blob,
  options: PdfOpenOptions & {
    pages?: string;
    dpi: number;
    format: 'png' | 'jpg';
    quality: number;
    onProgress?: (value: number) => void;
    signal?: AbortSignal;
  },
): Promise<RenderedPage[]> {
  const { doc, destroy } = await openPdf(file, options);
  try {
    const indices = parsePages(options.pages || '', doc.numPages);
    const results: RenderedPage[] = [];
    const mime = options.format === 'jpg' ? 'image/jpeg' : 'image/png';

    for (let i = 0; i < indices.length; i += 1) {
      if (options.signal) assertNotAborted(options.signal);
      const page = await doc.getPage(indices[i]);
      const canvas = document.createElement('canvas');
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        let scale = options.dpi / 72;
        const maxPixels = 40_000_000;
        if (baseViewport.width * scale * baseViewport.height * scale > maxPixels) {
          scale = Math.sqrt(maxPixels / (baseViewport.width * baseViewport.height));
        }
        const viewport = page.getViewport({ scale });
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas is not available in this browser.');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvas, canvasContext: context, viewport }).promise;
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (value) => (value ? resolve(value) : reject(new Error('Could not encode the rendered page.'))),
            mime,
            options.quality,
          );
        });
        results.push({
          name: `page-${String(indices[i]).padStart(3, '0')}.${options.format}`,
          bytes: new Uint8Array(await blob.arrayBuffer()),
          mime,
        });
      } finally {
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }
      options.onProgress?.((i + 1) / indices.length);
    }

    return results;
  } finally {
    await destroy().catch(() => undefined);
  }
}

async function pdfLib() {
  return import('pdf-lib');
}

/**
 * Load a PDF for editing with pdf-lib. Those tools cannot unlock encrypted
 * documents, so turn pdf-lib's parser errors into guidance a user can act on.
 */
async function loadForEditing(file: Blob) {
  const { PDFDocument } = await pdfLib();
  try {
    return await PDFDocument.load(new Uint8Array(await file.arrayBuffer()), {
      updateMetadata: false,
    });
  } catch (error) {
    const encrypted = error instanceof Error && /encrypt/i.test(error.message);
    const name =
      typeof File !== 'undefined' && file instanceof File ? `${file.name}: ` : '';
    throw new ConversionError(
      `${name}${encrypted ? 'This PDF is password-protected.' : 'This PDF could not be read.'}`,
      encrypted
        ? 'PDF tools cannot open encrypted PDFs. Remove the password first, then try again.'
        : 'The file may be damaged or use unsupported PDF features.',
    );
  }
}

export interface PdfImageInput {
  bytes: Uint8Array;
  type: 'jpg' | 'png';
}

export interface PageLayoutOptions {
  pageSize: string;
  orientation: string;
  margin: string;
}

const PAGE_SIZES: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

const MARGINS: Record<string, number> = {
  none: 0,
  narrow: 18,
  normal: 36,
  wide: 54,
};

export async function imagesToPdf(
  images: PdfImageInput[],
  options: PageLayoutOptions,
): Promise<Uint8Array> {
  const { PDFDocument } = await pdfLib();
  const doc = await PDFDocument.create();
  const margin = MARGINS[options.margin] ?? 36;

  for (const input of images) {
    const embedded =
      input.type === 'png'
        ? await doc.embedPng(input.bytes)
        : await doc.embedJpg(input.bytes);
    let pageWidth: number;
    let pageHeight: number;
    if (options.pageSize === 'fit') {
      pageWidth = (embedded.width * 72) / 96 + margin * 2;
      pageHeight = (embedded.height * 72) / 96 + margin * 2;
    } else {
      [pageWidth, pageHeight] = PAGE_SIZES[options.pageSize] || PAGE_SIZES.a4;
      const landscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && embedded.width > embedded.height);
      if (landscape) [pageWidth, pageHeight] = [pageHeight, pageWidth];
    }
    const page = doc.addPage([pageWidth, pageHeight]);
    const maxWidth = Math.max(1, pageWidth - margin * 2);
    const maxHeight = Math.max(1, pageHeight - margin * 2);
    const scale = Math.min(maxWidth / embedded.width, maxHeight / embedded.height);
    const width = embedded.width * scale;
    const height = embedded.height * scale;
    page.drawImage(embedded, {
      x: (pageWidth - width) / 2,
      y: (pageHeight - height) / 2,
      width,
      height,
    });
  }
  return doc.save();
}

export async function mergePdfs(files: Blob[]): Promise<Uint8Array> {
  const { PDFDocument } = await pdfLib();
  const merged = await PDFDocument.create();
  for (const file of files) {
    const source = await loadForEditing(file);
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }
  return merged.save();
}

export async function splitPdf(file: Blob, ranges: string): Promise<Array<{ name: string; bytes: Uint8Array }>> {
  const { PDFDocument } = await pdfLib();
  const source = await loadForEditing(file);
  const groups = ranges
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!groups.length) throw new Error('Enter at least one page range, for example 1-3,4-6.');
  const outputs: Array<{ name: string; bytes: Uint8Array }> = [];
  for (const group of groups) {
    const pages = parsePages(group, source.getPageCount());
    const doc = await PDFDocument.create();
    const copied = await doc.copyPages(source, pages.map((page) => page - 1));
    copied.forEach((page) => doc.addPage(page));
    outputs.push({
      name: `pages-${group.replace(/\s+/g, '')}.pdf`,
      bytes: await doc.save(),
    });
  }
  return outputs;
}

export async function rotatePdf(file: Blob, angle: number, pagesSpec: string): Promise<Uint8Array> {
  const { degrees } = await pdfLib();
  const doc = await loadForEditing(file);
  const pages = parsePages(pagesSpec, doc.getPageCount());
  for (const number of pages) {
    const page = doc.getPage(number - 1);
    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
  }
  return doc.save();
}
