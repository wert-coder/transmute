import { describe, expect, it } from 'vitest';
import { friendlyError } from './errors';

describe('friendly errors', () => {
  it('points password failures at the PDF password field', () => {
    expect(friendlyError(new Error('Incorrect Password'))).toBe(
      'This PDF needs a password. Enter it in the PDF password field and try again.',
    );
  });
});
