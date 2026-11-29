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
});
