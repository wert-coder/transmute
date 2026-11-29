import type { ConvertContext } from '../types';
import { readTextSmart, replaceExtension } from '../lib/files';
import {
  htmlTitle,
  htmlToMarkdown,
  htmlToText,
  markdownToHtml,
  normalizeHtml,
  sanitizeHtml,
  textToHtml,
  wrapHtmlDocument,
} from '../lib/html';

export const textConverter = {
  id: 'text-transform',
  label: 'Text & markup',
  engine: 'Browser',
  category: 'document' as const,
  from: ['md', 'html', 'txt'],
  to: ['html', 'md', 'txt'],
  options: [],
  async run(ctx: ConvertContext) {
    const { file, from, to, onProgress, signal } = ctx;
    const notes: string[] = [];
    onProgress(0.1);
    const raw = await readTextSmart(file);
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    onProgress(0.4);

    let html = '';
    if (from === 'html') {
      html = await sanitizeHtml(normalizeHtml(raw));
    } else if (from === 'md') {
      html = await sanitizeHtml(await markdownToHtml(raw));
    } else {
      html = textToHtml(raw);
    }

    const title = from === 'html' ? htmlTitle(html, file.name.replace(/\.[^.]+$/, '')) : file.name.replace(/\.[^.]+$/, '');

    if (to === 'html') {
      onProgress(1);
      return {
        blob: new Blob([wrapHtmlDocument(html, title)], { type: 'text/html' }),
        filename: replaceExtension(file.name, 'html'),
        notes,
      };
    }

    if (to === 'md') {
      if (from === 'txt') {
        notes.push('Plain text is kept as-is; paragraphs become Markdown blocks.');
        onProgress(1);
        return {
          blob: new Blob([raw.trim() + '\n'], { type: 'text/markdown' }),
          filename: replaceExtension(file.name, 'md'),
          notes,
        };
      }
      const markdown = await htmlToMarkdown(html);
      notes.push('Formatting was simplified to Markdown.');
      onProgress(1);
      return {
        blob: new Blob([markdown + '\n'], { type: 'text/markdown' }),
        filename: replaceExtension(file.name, 'md'),
        notes,
      };
    }

    const text = htmlToText(html);
    notes.push('Formatting, images and styles were removed.');
    onProgress(1);
    return {
      blob: new Blob([text + '\n'], { type: 'text/plain' }),
      filename: replaceExtension(file.name, 'txt'),
      notes,
    };
  },
};
