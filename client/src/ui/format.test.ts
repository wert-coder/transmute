import { describe, expect, it } from 'vitest';
import { canPreviewImage } from './format';

describe('result previews', () => {
  it('only previews image types the browser can display', () => {
    expect(canPreviewImage('image/jpeg')).toBe(true);
    expect(canPreviewImage('image/png')).toBe(true);
    expect(canPreviewImage('image/webp')).toBe(true);
    expect(canPreviewImage('image/x-icon')).toBe(true);
    expect(canPreviewImage('image/tiff')).toBe(false);
    expect(canPreviewImage('application/pdf')).toBe(false);
  });
});
