const MB = 1024 * 1024;

export const LIMITS = {
  maxFiles: 40,
  maxFileBytes: 500 * MB,
  maxMediaBytes: 300 * MB,
  maxPdfBytes: 150 * MB,
  maxTotalBytes: 1024 * MB,
  mediaWarnBytes: 60 * MB,
  pdfWarnBytes: 60 * MB,
  largeImageBytes: 40 * MB,
};

export function limitForExt(ext: string): number {
  if (['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'aiff', 'mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v', 'gif'].includes(ext)) {
    return LIMITS.maxMediaBytes;
  }
  if (ext === 'pdf') return LIMITS.maxPdfBytes;
  return LIMITS.maxFileBytes;
}

export function preflightMessage(ext: string, bytes: number): string | null {
  const limit = limitForExt(ext);
  if (bytes > limit) {
    return `This file is ${formatMb(bytes)}, above the ${formatMb(limit)} browser limit for .${ext}.`;
  }
  if (bytes > LIMITS.maxTotalBytes) {
    return 'This file is too large for the browser.';
  }
  return null;
}

export function warningFor(ext: string, bytes: number): string | null {
  if (bytes > LIMITS.mediaWarnBytes && isMedia(ext)) {
    return 'Large media file: conversion runs in this tab and may take several minutes.';
  }
  if (bytes > LIMITS.pdfWarnBytes && ext === 'pdf') {
    return 'Large PDF: rendering may use a lot of memory.';
  }
  if (bytes > LIMITS.largeImageBytes && isImage(ext)) {
    return 'Large image: the tab may briefly use a lot of memory.';
  }
  return null;
}

export function isMedia(ext: string): boolean {
  return [
    'mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'aiff',
    'mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v', 'gif',
  ].includes(ext);
}

export function isImage(ext: string): boolean {
  return ['png', 'jpg', 'webp', 'avif', 'gif', 'tiff', 'bmp', 'svg', 'ico', 'heic'].includes(ext);
}

function formatMb(bytes: number): string {
  return `${Math.round(bytes / MB)} MB`;
}
