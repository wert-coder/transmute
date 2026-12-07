export class ConversionError extends Error {
  hint?: string;

  constructor(message: string, hint?: string) {
    super(message);
    this.name = 'ConversionError';
    this.hint = hint;
  }
}

export function friendlyError(error: unknown): string {
  if (error instanceof ConversionError) {
    return error.hint ? `${error.message} ${error.hint}` : error.message;
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'Cancelled.';
  }
  if (error instanceof Error) {
    const message = error.message || 'Conversion failed.';
    if (/incorrect password|wrong password/i.test(message)) {
      return 'The PDF password is incorrect. Check it and try again.';
    }
    if (/password/i.test(message)) {
      return 'This PDF needs a password. Enter it in the PDF password field and try again.';
    }
    if (/error initializing output stream|error while opening encoder|unknown encoder/i.test(message)) {
      return 'This file could not be encoded. Try another target format or a smaller source file.';
    }
    if (/moov atom not found|invalid data found when processing input/i.test(message)) {
      return 'This media file is damaged or uses a format the browser engine cannot read.';
    }
    if (/out of memory|allocation failed/i.test(message)) {
      return 'The browser ran out of memory. Try a smaller file or fewer pages.';
    }
    if (/runtimeerror|memory access out of bounds|unreachable/i.test(message)) {
      return 'The browser media engine failed while processing this file. Try a smaller file or a different format.';
    }
    if (/invalid pdf|no pdf header|failed to parse pdf/i.test(message)) {
      return 'This file is not a valid PDF. It may be damaged or use unsupported features.';
    }
    if (/wasm|webassembly/i.test(message)) {
      return 'The conversion engine could not start in this browser. Try Chrome, Edge or Brave.';
    }
    return message;
  }
  return 'Something went wrong while converting this file.';
}

export function assertNotAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Conversion cancelled', 'AbortError');
  }
}
