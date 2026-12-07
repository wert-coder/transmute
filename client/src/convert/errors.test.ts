import { describe, expect, it } from 'vitest';
import { friendlyError } from './errors';

describe('friendly errors', () => {
  it('distinguishes an incorrect password from a missing one', () => {
    expect(friendlyError(new Error('Incorrect Password'))).toBe(
      'The PDF password is incorrect. Check it and try again.',
    );
    expect(friendlyError(new Error('No password given'))).toBe(
      'This PDF needs a password. Enter it in the PDF password field and try again.',
    );
  });

  it('explains invalid PDF data', () => {
    expect(friendlyError(new Error('Invalid PDF structure.'))).toBe(
      'This file is not a valid PDF. It may be damaged or use unsupported features.',
    );
  });

  it('explains a failed media engine', () => {
    expect(friendlyError(new Error('RuntimeError: memory access out of bounds'))).toBe(
      'The browser media engine failed while processing this file. Try a smaller file or a different format.',
    );
  });

  it('explains unsupported encoders and damaged media', () => {
    expect(
      friendlyError(new Error('Error initializing output stream 0:0 - open encoder failed')),
    ).toBe('This file could not be encoded. Try another target format or a smaller source file.');
    expect(friendlyError(new Error('input.mp4: Invalid data found when processing input'))).toBe(
      'This media file is damaged or uses a format the browser engine cannot read.',
    );
  });
});
