import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { mergePdfs, parsePages, rotatePdf, splitPdf } from './lib/pdf';
import { bytesToBlob } from './lib/files';

async function makePdf(label: string, pages = 2): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([240, 240]);
    page.drawText(`${label} ${index + 1}`, { x: 24, y: 200, size: 14 });
  }
  return bytesToBlob(await doc.save(), 'application/pdf');
}

async function pageCount(blob: Blob): Promise<number> {
  const doc = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
  return doc.getPageCount();
}

describe('PDF toolkit', () => {
  it('merges PDFs in order', async () => {
    const merged = await mergePdfs([await makePdf('A'), await makePdf('B', 1)]);
    expect(await pageCount(bytesToBlob(merged, 'application/pdf'))).toBe(3);
  });

  it('splits page ranges into separate documents', async () => {
    const source = await makePdf('Source', 4);
    const outputs = await splitPdf(source, '1-2,4');
    expect(outputs.map((output) => output.name)).toEqual(['pages-1-2.pdf', 'pages-4.pdf']);
    expect(await pageCount(bytesToBlob(outputs[0].bytes, 'application/pdf'))).toBe(2);
    expect(await pageCount(bytesToBlob(outputs[1].bytes, 'application/pdf'))).toBe(1);
  });

  it('rotates selected pages', async () => {
    const source = await makePdf('Source', 3);
    const rotated = await rotatePdf(source, 90, '2');
    const doc = await PDFDocument.load(rotated);
    expect(doc.getPage(0).getRotation().angle).toBe(0);
    expect(doc.getPage(1).getRotation().angle).toBe(90);
    expect(doc.getPage(2).getRotation().angle).toBe(0);
  });

  it('rejects empty or invalid ranges', async () => {
    const source = await makePdf('Source', 2);
    await expect(splitPdf(source, '')).rejects.toThrow(/at least one page range/);
    await expect(rotatePdf(source, 90, 'nope')).rejects.toThrow(/not a valid page selection/);
  });

  it('reports unreadable PDFs without asking for a password', async () => {
    const broken = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], {
      type: 'application/pdf',
    });
    await expect(mergePdfs([broken])).rejects.toThrow(/could not be read/i);
    await expect(splitPdf(broken, '1')).rejects.toThrow(/could not be read/i);
    await expect(rotatePdf(broken, 90, '')).rejects.toThrow(/could not be read/i);
  });

  it('clamps page ranges before iterating', () => {
    expect(parsePages('1-999999999', 4)).toEqual([1, 2, 3, 4]);
    expect(parsePages('0-2', 4)).toEqual([1, 2]);
    expect(parsePages('3-1', 4)).toEqual([1, 2, 3]);
    expect(parsePages('2-', 4)).toEqual([2, 3, 4]);
    expect(() => parsePages('9-12', 4)).toThrow(/No pages matched/);
    expect(() => parsePages('1,999', 4)).toThrow(/Page 999 is outside this PDF/);
    expect(() => parsePages('0', 4)).toThrow(/Page 0 is outside this PDF/);
  });
});
