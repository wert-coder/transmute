import { describe, expect, it } from 'vitest';
import {
  categoryFor,
  extForFile,
  extFromFilename,
  formatFor,
  formatLabel,
  isKnownFormat,
  normalizeExt,
} from './formats';

describe('format catalogue', () => {
  it('normalizes extensions and common aliases', () => {
    expect(normalizeExt('.JPEG')).toBe('jpg');
    expect(normalizeExt('tif')).toBe('tiff');
    expect(normalizeExt('yml')).toBe('yaml');
    expect(normalizeExt('  HTM  ')).toBe('html');
    expect(normalizeExt('markdown')).toBe('md');
    expect(normalizeExt('wave')).toBe('wav');
    expect(normalizeExt('unknown')).toBe('unknown');
  });

  it('reads the extension from awkward filenames', () => {
    expect(extFromFilename('report.final.PDF')).toBe('pdf');
    expect(extFromFilename('photo.jpeg?size=large')).toBe('jpg');
    expect(extFromFilename('README')).toBe('');
    expect(extFromFilename('trailing.')).toBe('');
    expect(extFromFilename('.env')).toBe('env');
  });

  it('falls back to the MIME type when a name has no usable extension', () => {
    expect(extForFile(new File(['x'], 'photo.jpeg'))).toBe('jpg');
    expect(extForFile(new File(['x'], 'no-extension', { type: 'image/png' }))).toBe('png');
    expect(extForFile(new File(['x'], 'clip', { type: 'video/quicktime' }))).toBe('mov');
    expect(extForFile(new File(['x'], 'sound', { type: 'audio/x-wav' }))).toBe('wav');
    expect(extForFile(new File(['x'], 'book.epub', { type: '' }))).toBe('epub');
  });

  it('exposes labels and categories used by the interface', () => {
    expect(formatLabel('md')).toBe('Markdown');
    expect(formatLabel('unknown')).toBe('UNKNOWN');
    expect(categoryFor('mp4')).toBe('video');
    expect(categoryFor('srt')).toBe('subtitle');
    expect(categoryFor('nope')).toBe('document');
    expect(formatFor('JPG')?.mime).toBe('image/jpeg');
    expect(isKnownFormat('csv')).toBe(true);
    expect(isKnownFormat('tar')).toBe(false);
  });
});
