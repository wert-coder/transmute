import type { ConvertContext } from '../types';
import { stringOption } from '../options';
import {
  buildDocx,
} from '../lib/docx';
import { buildEpub, readEpub } from '../lib/epub';
import {
  htmlToMarkdown,
  htmlToText,
  markdownToHtml,
  normalizeHtml,
  sanitizeHtml,
  textToHtml,
  wrapHtmlDocument,
} from '../lib/html';
import { htmlToPdf, layoutOptions } from '../lib/htmlToPdf';
import { extractPdfText } from '../lib/pdf';
import { readTextSmart, replaceExtension } from '../lib/files';

async function docxToHtml(file: Blob): Promise<{ html: string; messages: string[] }> {
  const mammoth = await import('mammoth');
  const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return {
    html: result.value || '',
    messages: result.messages.map((message) => message.message).filter(Boolean),
  };
}

async function docxToText(file: Blob): Promise<string> {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value || '';
}

const RTF_DESTINATIONS = new Set([
  'fonttbl',
  'colortbl',
  'stylesheet',
  'info',
  'pict',
  'object',
  'header',
  'footer',
  'footnote',
  'annotation',
  'rsidtbl',
  'listtable',
  'listoverridetable',
  'generator',
  'themedata',
  'colorschememapping',
  'datastore',
  'latentstyles',
  'xmlnstbl',
  'fldinst',
  'pntext',
  'listtext',
]);

function stripRtfDestinations(input: string): string {
  let output = '';
  for (let index = 0; index < input.length; index += 1) {
    if (input[index] !== '{') {
      output += input[index];
      continue;
    }
    let lookahead = index + 1;
    while (lookahead < input.length && /\s/.test(input[lookahead])) lookahead += 1;
    let destination = '';
    if (input[lookahead] === '\\') {
      if (input[lookahead + 1] === '*') destination = '*';
      else {
        const match = input.slice(lookahead + 1).match(/^[a-zA-Z]+/);
        if (match) destination = match[0].toLowerCase();
      }
    }
    if (!destination || (destination !== '*' && !RTF_DESTINATIONS.has(destination))) {
      output += input[index];
      continue;
    }
    let depth = 0;
    for (; index < input.length; index += 1) {
      if (input[index] === '{') depth += 1;
      else if (input[index] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
  }
  return output;
}

export function rtfToText(rtf: string): string {
  const openBrace = '\u0001';
  const closeBrace = '\u0002';
  const backslash = '\u0003';

  let text = rtf.replace(/\r\n?/g, '\n');
  // Protect escaped literals before control words and group braces are stripped.
  text = text
    .replace(/\\\\/g, backslash)
    .replace(/\\\{/g, openBrace)
    .replace(/\\\}/g, closeBrace);
  text = stripRtfDestinations(text);
  text = text.replace(/\\'([0-9a-fA-F]{2})/g, (_match, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  );
  text = text.replace(/\\u(-?\d+)\??/g, (_match, value: string) => {
    let code = Number.parseInt(value, 10);
    if (code < 0) code += 65536;
    return String.fromCharCode(code);
  });
  text = text
    .replace(/\\par[d]? ?/g, '\n')
    .replace(/\\line ?/g, '\n')
    .replace(/\\tab ?/g, '\t')
    .replace(/\\~/g, ' ')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replaceAll(openBrace, '{')
    .replaceAll(closeBrace, '}')
    .replaceAll(backslash, '\\');
  return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function htmlForTarget(ctx: ConvertContext): Promise<{ html: string; notes: string[] }> {
  const { file, from, options, signal } = ctx;
  const notes: string[] = [];
  let html = '';

  if (from === 'docx') {
    const result = await docxToHtml(file);
    html = result.html;
    if (result.messages.length) {
      notes.push('Some Word styling was simplified by the DOCX reader.');
    }
  } else if (from === 'epub') {
    const book = await readEpub(file);
    html = book.html;
    notes.push(...book.notes);
  } else if (from === 'html') {
    html = normalizeHtml(await readTextSmart(file));
  } else if (from === 'md') {
    html = await markdownToHtml(await readTextSmart(file));
  } else if (from === 'txt') {
    html = textToHtml(await readTextSmart(file));
  } else if (from === 'rtf') {
    html = textToHtml(rtfToText(await readTextSmart(file)));
    notes.push('RTF formatting was reduced to plain paragraphs.');
  } else if (from === 'pdf') {
    const result = await extractPdfText(file, {
      pages: stringOption(options, 'pages'),
      password: stringOption(options, 'pdfPassword'),
      signal,
      onProgress: ctx.onProgress,
    });
    html = textToHtml(result.text);
    notes.push(...result.notes);
    notes.push('PDF text was extracted; layout and images are not preserved.');
  } else {
    throw new Error(`Unsupported document source: ${from}`);
  }

  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
  return { html: await sanitizeHtml(html), notes };
}

export const docxReader = {
  id: 'docx-read',
  label: 'Word document reader',
  engine: 'mammoth',
  category: 'document' as const,
  from: ['docx'],
  to: ['html', 'txt', 'md'],
  options: [],
  async run(ctx: ConvertContext) {
    const { file, to, onProgress } = ctx;
    onProgress(0.15);
    const notes: string[] = [];
    if (to === 'txt') {
      const text = await docxToText(file);
      onProgress(1);
      return {
        blob: new Blob([text], { type: 'text/plain' }),
        filename: replaceExtension(file.name, 'txt'),
        notes,
      };
    }
    const result = await docxToHtml(file);
    if (result.messages.length) notes.push('Complex Word styling was simplified.');
    onProgress(0.7);
    if (to === 'md') {
      const markdown = await htmlToMarkdown(result.html);
      onProgress(1);
      return {
        blob: new Blob([markdown + '\n'], { type: 'text/markdown' }),
        filename: replaceExtension(file.name, 'md'),
        notes,
      };
    }
    onProgress(1);
    return {
      blob: new Blob([wrapHtmlDocument(result.html, file.name.replace(/\.[^.]+$/, ''))], {
        type: 'text/html',
      }),
      filename: replaceExtension(file.name, 'html'),
      notes,
    };
  },
};

export const epubReader = {
  id: 'epub-read',
  label: 'EPUB reader',
  engine: 'Browser',
  category: 'ebook' as const,
  from: ['epub'],
  to: ['html', 'txt', 'md'],
  options: [],
  async run(ctx: ConvertContext) {
    const { file, to, onProgress } = ctx;
    const book = await readEpub(file);
    onProgress(0.6);
    const html = await sanitizeHtml(book.html);
    const title = book.title || file.name.replace(/\.[^.]+$/, '');
    if (to === 'txt') {
      const text = htmlToText(html);
      onProgress(1);
      return {
        blob: new Blob([text + '\n'], { type: 'text/plain' }),
        filename: replaceExtension(file.name, 'txt'),
        notes: book.notes,
      };
    }
    if (to === 'md') {
      const markdown = await htmlToMarkdown(html);
      onProgress(1);
      return {
        blob: new Blob([markdown + '\n'], { type: 'text/markdown' }),
        filename: replaceExtension(file.name, 'md'),
        notes: book.notes,
      };
    }
    onProgress(1);
    return {
      blob: new Blob([wrapHtmlDocument(html, title)], { type: 'text/html' }),
      filename: replaceExtension(file.name, 'html'),
      notes: book.notes,
    };
  },
};

export const rtfReader = {
  id: 'rtf-read',
  label: 'Rich Text reader',
  engine: 'Browser',
  category: 'document' as const,
  from: ['rtf'],
  to: ['txt', 'html', 'md'],
  options: [],
  async run(ctx: ConvertContext) {
    const { file, to, onProgress } = ctx;
    const text = rtfToText(await readTextSmart(file));
    const notes = ['RTF support is basic: text and paragraphs are kept, complex formatting is not.'];
    onProgress(0.8);
    if (to === 'html') {
      onProgress(1);
      return {
        blob: new Blob([wrapHtmlDocument(textToHtml(text), file.name.replace(/\.[^.]+$/, ''))], {
          type: 'text/html',
        }),
        filename: replaceExtension(file.name, 'html'),
        notes,
      };
    }
    onProgress(1);
    return {
      blob: new Blob([text + '\n'], {
        type: to === 'md' ? 'text/markdown' : 'text/plain',
      }),
      filename: replaceExtension(file.name, to),
      notes,
    };
  },
};

export const toDocx = {
  id: 'to-docx',
  label: 'Word writer',
  engine: 'Browser',
  category: 'document' as const,
  from: ['html', 'md', 'txt', 'epub', 'rtf'],
  to: ['docx'],
  options: [],
  async run(ctx: ConvertContext) {
    const { file, onProgress } = ctx;
    const { html, notes } = await htmlForTarget(ctx);
    onProgress(0.7);
    const title = file.name.replace(/\.[^.]+$/, '');
    const blob = await buildDocx(html, { title });
    onProgress(1);
    return {
      blob,
      filename: replaceExtension(file.name, 'docx'),
      notes: [...notes, 'DOCX output is rebuilt with clean styles; images are omitted.'],
    };
  },
};

export const toPdf = {
  id: 'to-pdf',
  label: 'PDF writer',
  engine: 'Chromium renderer',
  category: 'document' as const,
  from: ['html', 'md', 'txt', 'docx', 'epub', 'rtf'],
  to: ['pdf'],
  options: ['pageSize', 'orientation', 'margin', 'pdfQuality'],
  async run(ctx: ConvertContext) {
    const { file, options, onProgress } = ctx;
    const { html, notes } = await htmlForTarget(ctx);
    onProgress(0.45);
    const blob = await htmlToPdf(html, layoutOptions(options));
    onProgress(1);
    return {
      blob,
      filename: replaceExtension(file.name, 'pdf'),
      notes: [
        ...notes,
        'HTML-to-PDF renders pages as images, so text is not selectable.',
      ],
    };
  },
};

export const toEpub = {
  id: 'to-epub',
  label: 'EPUB writer',
  engine: 'Browser',
  category: 'ebook' as const,
  from: ['html', 'md', 'txt', 'docx'],
  to: ['epub'],
  options: [],
  async run(ctx: ConvertContext) {
    const { file, onProgress } = ctx;
    const { html, notes } = await htmlForTarget(ctx);
    onProgress(0.65);
    const title = file.name.replace(/\.[^.]+$/, '');
    const blob = await buildEpub(html, { title });
    onProgress(1);
    return {
      blob,
      filename: replaceExtension(file.name, 'epub'),
      notes: [...notes, 'EPUB images are embedded when they were data URIs.'],
    };
  },
};
