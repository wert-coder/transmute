import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import {
  formatBytes,
  replaceExtension,
  safeZipPath,
  sanitizeFilename,
  uniqueFilename,
  zipBlob,
} from './lib/files';

describe('file naming', () => {
  it('formats byte sizes for the interface', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(999)).toBe('999 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(10 * 1024)).toBe('10 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(-1)).toBe('—');
  });

  it('sanitizes unsafe filenames and extensions', () => {
    expect(sanitizeFilename('  ../bad:name?.txt  ')).toBe('..-bad-name-.txt');
    expect(sanitizeFilename('...')).toBe('file');
    expect(replaceExtension('report.final.docx', 'pdf')).toBe('report.final.pdf');
    expect(replaceExtension('no-extension', 'txt')).toBe('no-extension.txt');
  });

  it('keeps extensions on long names and avoids Windows reserved names', () => {
    const cleaned = sanitizeFilename(`${'a'.repeat(200)}.pdf`);
    expect(cleaned).toHaveLength(160);
    expect(cleaned.endsWith('.pdf')).toBe(true);
    expect(sanitizeFilename('CON.pdf')).toBe('_CON.pdf');
    expect(sanitizeFilename('lpt1')).toBe('_lpt1');
    expect(sanitizeFilename('notes...')).toBe('notes');
  });

  it('makes duplicate output names unique', () => {
    const used = new Set<string>();
    expect(uniqueFilename('photo.jpg', used)).toBe('photo.jpg');
    expect(uniqueFilename('photo.jpg', used)).toBe('photo (2).jpg');
    expect(uniqueFilename('photo.jpg', used)).toBe('photo (3).jpg');
  });
});

describe('zip packaging', () => {
  it('writes and reads a zip, with safe paths', async () => {
    expect(safeZipPath('../secret/../file.txt')).toBe('secret/file.txt');
    expect(safeZipPath('reports/bad:name?.txt')).toBe('reports/bad-name-.txt');
    const blob = zipBlob([
      { name: 'results/one.txt', data: 'one' },
      { name: '../two.txt', data: 'two' },
    ]);
    expect(blob.type).toBe('application/zip');
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(new TextDecoder().decode(files['results/one.txt'])).toBe('one');
    expect(new TextDecoder().decode(files['two.txt'])).toBe('two');
    expect(Object.keys(files)).toHaveLength(2);
  });

  it('keeps duplicate zip entries instead of overwriting them', async () => {
    const blob = zipBlob([
      { name: 'pages-1-2.pdf', data: 'first' },
      { name: 'pages-1-2.pdf', data: 'second' },
      { name: 'folder/report.txt', data: 'a' },
      { name: 'folder/report.txt', data: 'b' },
      { name: 'Photo.JPG', data: 'upper' },
      { name: 'photo.jpg', data: 'lower' },
    ]);
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(new TextDecoder().decode(files['pages-1-2.pdf'])).toBe('first');
    expect(new TextDecoder().decode(files['pages-1-2 (2).pdf'])).toBe('second');
    expect(new TextDecoder().decode(files['folder/report.txt'])).toBe('a');
    expect(new TextDecoder().decode(files['folder/report (2).txt'])).toBe('b');
    expect(new TextDecoder().decode(files['Photo.JPG'])).toBe('upper');
    expect(new TextDecoder().decode(files['photo (2).jpg'])).toBe('lower');
    expect(Object.keys(files)).toHaveLength(6);
  });
});
