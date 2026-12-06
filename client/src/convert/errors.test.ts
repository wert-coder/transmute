import { describe, expect, it } from 'vitest';
import { friendlyError } from './errors';

describe('friendly errors', () => {
  it('points password failures at the PDF password field', () => {
    expect(friendlyError(new Error('Incorrect Password'))).toBe(
      'This PDF needs a password. Enter it in the PDF password field and try again.',
    );
  });

  it('explains invalid PDF data', () => {
    expect(friendlyError(new Error('Invalid PDF structure.'))).toBe(
      'This file is not a valid PDF. It may be damaged or use unsupported features.',
    );
  });
});
