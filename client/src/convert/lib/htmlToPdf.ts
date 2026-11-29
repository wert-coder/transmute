import type { OptionValues } from '../types';
import { stringOption } from '../options';
import { sanitizeHtml } from './html';

const PDF_STYLES = `
  * { box-sizing: border-box; }
  .t-root {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    font-size: 12pt; line-height: 1.6; color: #16130d; background: #ffffff;
    padding: 0; margin: 0;
  }
  .t-root h1, .t-root h2, .t-root h3, .t-root h4, .t-root h5, .t-root h6 {
    line-height: 1.22; margin: 1.35em 0 0.45em; font-weight: 650; page-break-after: avoid;
  }
  .t-root h1 { font-size: 2em; }
  .t-root h2 { font-size: 1.5em; }
  .t-root h3 { font-size: 1.25em; }
  .t-root p, .t-root ul, .t-root ol, .t-root blockquote, .t-root pre, .t-root table { margin: 0 0 1em; }
  .t-root ul, .t-root ol { padding-left: 1.35em; }
  .t-root li { margin: 0.18em 0; }
  .t-root blockquote { border-left: 3px solid #d8d0bf; padding: 0.1em 0 0.1em 1em; color: #5a5449; }
  .t-root code, .t-root pre { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; }
  .t-root code { background: #f5f2ea; padding: 0.1em 0.3em; border-radius: 4px; }
  .t-root pre { background: #f5f2ea; border: 1px solid #e2dbcd; border-radius: 6px; padding: 12px 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .t-root pre code { background: none; padding: 0; }
  .t-root img { max-width: 100%; height: auto; }
  .t-root table { border-collapse: collapse; width: 100%; }
  .t-root th, .t-root td { border: 1px solid #d8d0bf; padding: 6px 9px; text-align: left; vertical-align: top; }
  .t-root th { background: #f5f2ea; }
  .t-root hr { border: 0; border-top: 1px solid #d8d0bf; margin: 1.8em 0; }
  .t-root a { color: #b83a13; }
  .t-root .page-break { break-before: page; }
`;

const PAGE_PT: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  fit: [595.28, 841.89],
};

const MARGINS_PT: Record<string, number> = {
  none: 0,
  narrow: 18,
  normal: 36,
  wide: 54,
};

export interface HtmlToPdfOptions {
  pageSize: string;
  orientation: string;
  margin: string;
  quality: string;
}

function qualitySettings(quality: string): { scale: number; jpeg: number } {
  switch (quality) {
    case 'high':
      return { scale: 3, jpeg: 0.96 };
    case 'small':
      return { scale: 1.5, jpeg: 0.86 };
    default:
      return { scale: 2, jpeg: 0.92 };
  }
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve) => {
          if (image.complete) return resolve();
          image.onload = () => resolve();
          image.onerror = () => resolve();
          window.setTimeout(() => resolve(), 6000);
        }),
    ),
  );
}

export async function htmlToPdf(html: string, options: HtmlToPdfOptions): Promise<Blob> {
  const clean = await sanitizeHtml(html, { strict: true });
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  const orientation =
    options.orientation === 'landscape' ? 'landscape' : 'portrait';
  let [pageWidth, pageHeight] = PAGE_PT[options.pageSize] || PAGE_PT.a4;
  if (orientation === 'landscape') [pageWidth, pageHeight] = [pageHeight, pageWidth];
  const margin = MARGINS_PT[options.margin] ?? 36;
  const contentWidthPt = pageWidth - margin * 2;
  const contentHeightPt = pageHeight - margin * 2;
  const pxPerPt = 96 / 72;
  const hostWidthPx = Math.max(320, contentWidthPt * pxPerPt);

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-200000px';
  host.style.top = '0';
  host.style.width = `${hostWidthPx}px`;
  host.style.background = '#ffffff';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const style = document.createElement('style');
  style.textContent = PDF_STYLES;
  const content = document.createElement('div');
  content.className = 't-root';
  content.innerHTML = clean;
  host.append(style, content);
  document.body.appendChild(host);

  try {
    await waitForImages(content);
    if (document.fonts?.ready) await document.fonts.ready;
    const { scale, jpeg } = qualitySettings(options.quality);
    const canvas = await html2canvas(host, {
      scale,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: false,
      width: hostWidthPx,
      windowWidth: hostWidthPx,
    });

    const pdf = new jsPDF({
      orientation,
      unit: 'pt',
      format: options.pageSize === 'letter' ? 'letter' : 'a4',
      compress: true,
    });

    const sliceHeightPx = Math.max(1, Math.floor((contentHeightPt / contentWidthPt) * canvas.width));
    let offsetY = 0;
    let pageIndex = 0;
    while (offsetY < canvas.height) {
      if (pageIndex > 0) pdf.addPage();
      const height = Math.min(sliceHeightPx, canvas.height - offsetY);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = height;
      const ctx = slice.getContext('2d');
      if (!ctx) throw new Error('Canvas is not available in this browser.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, offsetY, canvas.width, height, 0, 0, canvas.width, height);
      const data = slice.toDataURL('image/jpeg', jpeg);
      const drawWidth = contentWidthPt;
      const drawHeight = (height / canvas.width) * contentWidthPt;
      pdf.addImage(data, 'JPEG', margin, margin, drawWidth, drawHeight, undefined, 'FAST');
      offsetY += height;
      pageIndex += 1;
    }

    return pdf.output('blob');
  } catch (error) {
    throw new Error(
      `The page could not be rendered to PDF. ${(error as Error).message || ''} Try the HTML output or a smaller document.`,
    );
  } finally {
    host.remove();
  }
}

export function layoutOptions(options: OptionValues): HtmlToPdfOptions {
  return {
    pageSize: stringOption(options, 'pageSize') || 'a4',
    orientation: stringOption(options, 'orientation') || 'portrait',
    margin: stringOption(options, 'margin') || 'normal',
    quality: stringOption(options, 'pdfQuality') || 'balanced',
  };
}
