import type { OptionValues } from '../types';
import { stringOption } from '../options';
import { bytesToBlob } from './files';
import { ConversionError } from '../errors';

export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  dispose?: () => void;
  notes: string[];
}

const MAX_PIXELS = 80_000_000;

function exceedsPixelLimit(width: number, height: number): boolean {
  return width > 0 && height > 0 && width * height > MAX_PIXELS;
}

function tooLargeError(): ConversionError {
  return new ConversionError(
    'This image is too large to process safely in a browser tab.',
    'Resize it below 80 megapixels first.',
  );
}

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new ConversionError('Canvas is not available in this browser.');
  return ctx;
}

async function imageElement(blob: Blob): Promise<{ image: HTMLImageElement; revoke: () => void }> {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new ConversionError('The browser could not decode this image.', 'Try a different source file.');
  }
  return { image, revoke: () => URL.revokeObjectURL(url) };
}

async function bitmapOrImage(blob: Blob): Promise<DecodedImage> {
  try {
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      dispose: () => bitmap.close(),
      notes: [],
    };
  } catch {
    const { image, revoke } = await imageElement(blob);
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      dispose: revoke,
      notes: [],
    };
  }
}

export async function decodeImage(file: Blob, ext: string): Promise<DecodedImage> {
  if (ext === 'heic') {
    const mod = await import('heic2any');
    const heic2any = mod.default;
    let converted: Blob | Blob[];
    try {
      converted = await heic2any({ blob: file, toType: 'image/png', quality: 0.95 });
    } catch {
      throw new ConversionError(
        'This HEIC photo could not be decoded.',
        'The HEIC engine only supports standard HEIF photos.',
      );
    }
    const blob = Array.isArray(converted) ? converted[0] : converted;
    const decoded = await bitmapOrImage(blob);
    if (exceedsPixelLimit(decoded.width, decoded.height)) {
      decoded.dispose?.();
      throw tooLargeError();
    }
    decoded.notes.push('HEIC was decoded in the browser.');
    return decoded;
  }

  if (ext === 'tiff') {
    const UTIF = await import('utif');
    const buffer = await file.arrayBuffer();
    const pages = UTIF.decode(buffer);
    if (!pages.length) throw new ConversionError('This TIFF has no readable pages.');
    const page = pages[0];
    const widthTag = page['t256'];
    const heightTag = page['t257'];
    const taggedWidth =
      Array.isArray(widthTag) && typeof widthTag[0] === 'number' ? widthTag[0] : 0;
    const taggedHeight =
      Array.isArray(heightTag) && typeof heightTag[0] === 'number' ? heightTag[0] : 0;
    if (exceedsPixelLimit(taggedWidth, taggedHeight)) throw tooLargeError();
    UTIF.decodeImage(buffer, page);
    const width = page.width;
    const height = page.height;
    if (exceedsPixelLimit(width, height)) throw tooLargeError();
    const rgba = UTIF.toRGBA8(page);
    const canvas = canvasOf(width, height);
    const ctx = contextOf(canvas);
    const imageData = ctx.createImageData(width, height);
    imageData.data.set(rgba);
    ctx.putImageData(imageData, 0, 0);
    return {
      source: canvas,
      width,
      height,
      notes: pages.length > 1 ? ['Only the first TIFF page was used.'] : [],
    };
  }

  const decoded = await bitmapOrImage(file);
  if (exceedsPixelLimit(decoded.width, decoded.height)) {
    decoded.dispose?.();
    throw tooLargeError();
  }
  if (ext === 'gif') {
    decoded.notes.push('Only the first frame of the GIF is used.');
  }
  return decoded;
}

export function drawImage(
  decoded: DecodedImage,
  targetWidth: number,
  targetHeight: number,
  background?: string,
): HTMLCanvasElement {
  const canvas = canvasOf(targetWidth, targetHeight);
  const ctx = contextOf(canvas);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export interface RenderOptions {
  maxWidth: number;
  flatten: boolean;
  background: string;
}

export function renderImage(decoded: DecodedImage, options: RenderOptions): HTMLCanvasElement {
  let width = decoded.width;
  let height = decoded.height;
  if (options.maxWidth > 0 && width > options.maxWidth) {
    width = options.maxWidth;
    height = Math.max(1, Math.round((decoded.height / decoded.width) * width));
  }
  if (width * height > MAX_PIXELS) {
    throw new ConversionError('The requested image size is too large.', 'Lower the maximum width.');
  }
  return drawImage(decoded, width, height, options.flatten ? options.background : undefined);
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else {
          reject(
            new ConversionError(
              `This browser cannot encode ${mime.replace('image/', '').toUpperCase()}.`,
              'Try PNG, JPEG or WebP instead.',
            ),
          );
        }
      },
      mime,
      quality,
    );
  });
}

export async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await canvasToBlob(canvas, 'image/png');
  return new Uint8Array(await blob.arrayBuffer());
}

export async function encodeGif(canvas: HTMLCanvasElement): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const ctx = contextOf(canvas);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const palette = quantize(data, 256);
  const index = applyPalette(data, palette);
  const gif = GIFEncoder();
  gif.writeFrame(index, canvas.width, canvas.height, { palette });
  gif.finish();
  return bytesToBlob(gif.bytes(), 'image/gif');
}

export async function encodeTiff(canvas: HTMLCanvasElement): Promise<Blob> {
  const UTIF = await import('utif');
  const ctx = contextOf(canvas);
  const rgba = new Uint8Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
  const buffer = UTIF.encodeImage(rgba, canvas.width, canvas.height);
  return new Blob([buffer], { type: 'image/tiff' });
}

export function encodeBmp(canvas: HTMLCanvasElement): Blob {
  const ctx = contextOf(canvas);
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height).data;
  const rowSize = (width * 3 + 3) & ~3;
  const pixelBytes = rowSize * height;
  const fileSize = 54 + pixelBytes;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  view.setUint8(0, 0x42);
  view.setUint8(1, 0x4d);
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelBytes, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);
  const bytes = new Uint8Array(buffer);
  for (let y = 0; y < height; y += 1) {
    const sourceY = height - 1 - y;
    let offset = 54 + y * rowSize;
    for (let x = 0; x < width; x += 1) {
      const source = (sourceY * width + x) * 4;
      bytes[offset] = imageData[source + 2];
      bytes[offset + 1] = imageData[source + 1];
      bytes[offset + 2] = imageData[source];
      offset += 3;
    }
  }
  return new Blob([buffer], { type: 'image/bmp' });
}

export async function encodeIco(
  decoded: DecodedImage,
  background: string,
): Promise<Blob> {
  const sizes = [16, 32, 48, 64, 128, 256].filter(
    (size) => size <= Math.max(decoded.width, decoded.height) || size === 16,
  );
  const pngs: Array<{ size: number; bytes: Uint8Array }> = [];
  for (const size of sizes) {
    const canvas = canvasOf(size, size);
    const ctx = contextOf(canvas);
    const scale = Math.min(size / decoded.width, size / decoded.height);
    const drawWidth = Math.max(1, Math.round(decoded.width * scale));
    const drawHeight = Math.max(1, Math.round(decoded.height * scale));
    const x = Math.round((size - drawWidth) / 2);
    const y = Math.round((size - drawHeight) / 2);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size, size);
    }
    ctx.drawImage(decoded.source, x, y, drawWidth, drawHeight);
    pngs.push({ size, bytes: await canvasToPngBytes(canvas) });
  }

  const headerSize = 6 + pngs.length * 16;
  const total = headerSize + pngs.reduce((sum, png) => sum + png.bytes.length, 0);
  const buffer = new ArrayBuffer(total);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, pngs.length, true);
  let offset = headerSize;
  pngs.forEach((png, index) => {
    const entry = 6 + index * 16;
    view.setUint8(entry, png.size >= 256 ? 0 : png.size);
    view.setUint8(entry + 1, png.size >= 256 ? 0 : png.size);
    view.setUint8(entry + 2, 0);
    view.setUint8(entry + 3, 0);
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, png.bytes.length, true);
    view.setUint32(entry + 12, offset, true);
    bytes.set(png.bytes, offset);
    offset += png.bytes.length;
  });
  return new Blob([buffer], { type: 'image/x-icon' });
}

export function shouldFlatten(target: string): boolean {
  return ['jpg', 'bmp'].includes(target);
}

export function qualityFor(options: OptionValues): number {
  switch (stringOption(options, 'imageQuality')) {
    case 'high':
      return 0.94;
    case 'small':
      return 0.7;
    default:
      return 0.84;
  }
}

let avifSupport: Promise<boolean> | null = null;

export function detectAvifEncode(): Promise<boolean> {
  if (!avifSupport) {
    avifSupport = (async () => {
      try {
        const canvas = canvasOf(2, 2);
        const blob = await canvasToBlob(canvas, 'image/avif', 0.8);
        return blob.type === 'image/avif';
      } catch {
        return false;
      }
    })();
  }
  return avifSupport;
}

export function hasAlphaTarget(ext: string): boolean {
  return ['png', 'webp', 'avif', 'gif', 'tiff', 'ico'].includes(ext);
}

export function imageBackground(options: OptionValues): string {
  return stringOption(options, 'background') === 'black' ? '#000000' : '#ffffff';
}

export function flattenForTarget(target: string, options: OptionValues): string | undefined {
  return hasAlphaTarget(target) ? undefined : imageBackground(options);
}
