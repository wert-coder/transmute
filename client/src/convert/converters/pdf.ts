import type { ConvertContext } from '../types';
import { numericOption, stringOption } from '../options';
import {
  canvasToBlob,
  decodeImage,
  detectAvifEncode,
  encodeBmp,
  encodeGif,
  encodeIco,
  encodeTiff,
  flattenForTarget,
  qualityFor,
  renderImage,
  shouldFlatten,
} from '../lib/canvas';
import { canonicalLayout } from '../lib/layout';
import { bytesToBlob, replaceExtension, zipBlob } from '../lib/files';
import { extractPdfText, imagesToPdf, renderPdfPages } from '../lib/pdf';
import { htmlToMarkdown, textToHtml, wrapHtmlDocument } from '../lib/html';
import { buildDocx } from '../lib/docx';

const IMAGE_INPUTS = ['png', 'jpg', 'webp', 'avif', 'gif', 'tiff', 'bmp', 'svg', 'ico', 'heic'];
const IMAGE_TARGETS = ['png', 'jpg', 'webp', 'gif', 'bmp', 'tiff', 'ico'];

let avifSupported = true;
export function setAvifSupport(value: boolean): void {
  avifSupported = value;
}
export async function probeAvifSupport(): Promise<boolean> {
  avifSupported = await detectAvifEncode();
  return avifSupported;
}

async function transformImage(ctx: ConvertContext, target: string) {
  const { file, from, options, onProgress, signal } = ctx;
  const decoded = await decodeImage(file, from);
  if (signal.aborted) {
    decoded.dispose?.();
    throw new DOMException('Cancelled', 'AbortError');
  }
  onProgress(0.45);
  const notes = [...decoded.notes];
  try {
    if (target === 'ico') {
      const blob = await encodeIco(decoded, '');
      onProgress(1);
      notes.push('ICO includes 16–256 px sizes. Transparent areas are kept.');
      return { blob, filename: replaceExtension(file.name, 'ico'), notes };
    }

    const flatten = shouldFlatten(target) || target === 'gif';
    const background = flatten ? flattenForTarget(target, options) || '#ffffff' : undefined;
    const canvas = renderImage(decoded, {
      maxWidth: numericOption(options, 'maxWidth'),
      flatten: Boolean(flatten),
      background: background || '#ffffff',
    });
    onProgress(0.7);

    let blob: Blob;
    if (target === 'png') blob = await canvasToBlob(canvas, 'image/png');
    else if (target === 'jpg') blob = await canvasToBlob(canvas, 'image/jpeg', qualityFor(options));
    else if (target === 'webp') blob = await canvasToBlob(canvas, 'image/webp', qualityFor(options));
    else if (target === 'gif') {
      blob = await encodeGif(canvas);
      notes.push('The GIF is a single frame.');
    } else if (target === 'bmp') {
      blob = encodeBmp(canvas);
    } else if (target === 'tiff') {
      blob = await encodeTiff(canvas);
      notes.push('TIFF is written uncompressed, so it can be large.');
    } else if (target === 'avif') {
      blob = await canvasToBlob(canvas, 'image/avif', qualityFor(options));
    } else {
      throw new Error(`Unsupported image target: ${target}`);
    }
    onProgress(1);
    notes.push('Metadata was stripped by re-encoding.');
    return { blob, filename: replaceExtension(file.name, target), notes };
  } finally {
    decoded.dispose?.();
  }
}

export const imageTransform = {
  id: 'image-transform',
  label: 'Image converter',
  engine: 'Canvas',
  category: 'image' as const,
  from: IMAGE_INPUTS,
  to: IMAGE_TARGETS,
  options: ['imageQuality', 'maxWidth', 'background'],
  async run(ctx: ConvertContext) {
    return transformImage(ctx, ctx.to);
  },
};

export const imageAvif = {
  id: 'image-avif',
  label: 'AVIF encoder',
  engine: 'Canvas',
  category: 'image' as const,
  from: IMAGE_INPUTS,
  to: ['avif'],
  options: ['imageQuality', 'maxWidth', 'background'],
  available: () => avifSupported,
  unavailableReason: 'This browser cannot encode AVIF. Try Chrome, Edge or Brave.',
  async run(ctx: ConvertContext) {
    return transformImage(ctx, 'avif');
  },
};

export const imageToPdf = {
  id: 'image-to-pdf',
  label: 'Images to PDF',
  engine: 'pdf-lib',
  category: 'image' as const,
  from: IMAGE_INPUTS,
  to: ['pdf'],
  options: ['imagePageSize', 'orientation', 'margin', 'imageQuality', 'maxWidth'],
  async run(ctx: ConvertContext) {
    const { file, from, options, onProgress, signal } = ctx;
    const decoded = await decodeImage(file, from);
    if (signal.aborted) {
      decoded.dispose?.();
      throw new DOMException('Cancelled', 'AbortError');
    }
    onProgress(0.4);
    const canvas = renderImage(decoded, {
      maxWidth: numericOption(options, 'maxWidth'),
      flatten: true,
      background: '#ffffff',
    });
    decoded.dispose?.();
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', Math.max(0.86, qualityFor(options)));
    onProgress(0.7);
    const bytes = await imagesToPdf(
      [{ bytes: new Uint8Array(await jpeg.arrayBuffer()), type: 'jpg' }],
      canonicalLayout(options, 'imagePageSize'),
    );
    onProgress(1);
    return {
      blob: bytesToBlob(bytes, 'application/pdf'),
      filename: replaceExtension(file.name, 'pdf'),
      notes: ['Transparency is flattened to white. The image is embedded as high-quality JPEG.'],
    };
  },
};

export const pdfText = {
  id: 'pdf-text',
  label: 'PDF text extractor',
  engine: 'pdf.js',
  category: 'document' as const,
  from: ['pdf'],
  to: ['txt', 'html', 'md'],
  options: ['pages', 'pdfPassword'],
  async run(ctx: ConvertContext) {
    const { file, to, options, onProgress, signal } = ctx;
    const result = await extractPdfText(file, {
      pages: stringOption(options, 'pages'),
      password: stringOption(options, 'pdfPassword'),
      signal,
      onProgress: (value) => onProgress(value * 0.8),
    });
    const base = file.name.replace(/\.[^.]+$/, '') || 'document';
    const notes = [...result.notes, `Extracted ${result.pagesRead} page${result.pagesRead === 1 ? '' : 's'}.`];
    if (to === 'txt') {
      onProgress(1);
      return {
        blob: new Blob([result.text + '\n'], { type: 'text/plain' }),
        filename: replaceExtension(file.name, 'txt'),
        notes,
      };
    }
    const body = textToHtml(result.text);
    if (to === 'html') {
      onProgress(1);
      return {
        blob: new Blob([wrapHtmlDocument(body, base)], { type: 'text/html' }),
        filename: replaceExtension(file.name, 'html'),
        notes,
      };
    }
    const markdown = await htmlToMarkdown(body);
    onProgress(1);
    return {
      blob: new Blob([markdown + '\n'], { type: 'text/markdown' }),
      filename: replaceExtension(file.name, 'md'),
      notes,
    };
  },
};

export const pdfImages = {
  id: 'pdf-images',
  label: 'PDF page renderer',
  engine: 'pdf.js + Canvas',
  category: 'document' as const,
  from: ['pdf'],
  to: ['png', 'jpg'],
  options: ['pages', 'pdfDpi', 'pdfPassword', 'imageQuality'],
  async run(ctx: ConvertContext) {
    const { file, to, options, onProgress, signal } = ctx;
    const dpi = Number(stringOption(options, 'pdfDpi')) || 150;
    const pages = await renderPdfPages(file, {
      pages: stringOption(options, 'pages'),
      password: stringOption(options, 'pdfPassword'),
      dpi,
      format: to as 'png' | 'jpg',
      quality: qualityFor(options),
      signal,
      onProgress: (value) => onProgress(value * 0.9),
    });
    const base = file.name.replace(/\.[^.]+$/, '') || 'document';
    const notes = [`Rendered ${pages.length} page${pages.length === 1 ? '' : 's'} at ${dpi} DPI.`];
    if (pages.length === 1) {
      onProgress(1);
      return {
        blob: bytesToBlob(pages[0].bytes, pages[0].mime),
        filename: `${base}.${to}`,
        notes,
      };
    }
    onProgress(1);
    return {
      blob: zipBlob(
        pages.map((page) => ({ name: page.name, data: page.bytes })),
        1,
      ),
      filename: `${base}-pages.zip`,
      notes: [...notes, 'Multiple pages are packaged in a ZIP file.'],
    };
  },
};

export const pdfToDocx = {
  id: 'pdf-docx',
  label: 'PDF to Word',
  engine: 'pdf.js + DOCX writer',
  category: 'document' as const,
  from: ['pdf'],
  to: ['docx'],
  options: ['pages', 'pdfPassword'],
  async run(ctx: ConvertContext) {
    const { file, options, onProgress, signal } = ctx;
    const result = await extractPdfText(file, {
      pages: stringOption(options, 'pages'),
      password: stringOption(options, 'pdfPassword'),
      signal,
      onProgress: (value) => onProgress(value * 0.7),
    });
    if (!result.text.trim()) {
      throw new Error('No selectable text was found in this PDF. Scanned PDFs need OCR, which is not included.');
    }
    const blob = await buildDocx(textToHtml(result.text), {
      title: file.name.replace(/\.[^.]+$/, ''),
    });
    onProgress(1);
    return {
      blob,
      filename: replaceExtension(file.name, 'docx'),
      notes: [...result.notes, 'Text and paragraphs are preserved; layout, tables and images are not.'],
    };
  },
};
