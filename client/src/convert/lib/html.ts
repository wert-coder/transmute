import { escapeHtml } from './files';

export interface SanitizeOptions {
  /** Remove anything that could load a remote resource or inject layout. */
  strict?: boolean;
}

const ALWAYS_FORBIDDEN_TAGS = [
  'script',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
];

const UNSAFE_URL = /^\s*(?:javascript|vbscript|data:text\/html)/i;
const STRICT_FORBIDDEN_TAGS = new Set([
  ...ALWAYS_FORBIDDEN_TAGS,
  'style',
  'video',
  'audio',
  'source',
  'track',
  'svg',
  'math',
]);
const ALWAYS_FORBIDDEN_TAGS_SET = new Set(ALWAYS_FORBIDDEN_TAGS);
const STRICT_FORBIDDEN_ATTRS = new Set(['style', 'srcset', 'poster', 'background', 'xlink:href']);
const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'poster', 'background', 'srcset', 'xlink:href']);

function scrubDocument(doc: Document, strict: boolean): void {
  const forbiddenTags = strict ? STRICT_FORBIDDEN_TAGS : ALWAYS_FORBIDDEN_TAGS_SET;
  for (const element of Array.from(doc.querySelectorAll('*'))) {
    if (forbiddenTags.has(element.tagName.toLowerCase())) {
      element.remove();
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (
        name.startsWith('on') ||
        name === 'srcdoc' ||
        (strict && STRICT_FORBIDDEN_ATTRS.has(name)) ||
        (URL_ATTRS.has(name) && UNSAFE_URL.test(attribute.value))
      ) {
        element.removeAttribute(attribute.name);
      }
    }
  }
}

export async function sanitizeHtml(
  html: string,
  options: SanitizeOptions = {},
): Promise<string> {
  const imported = (await import('dompurify')).default as unknown;
  const purifier = imported as { sanitize?: (input: string, config: Record<string, unknown>) => string };
  const clean =
    typeof purifier.sanitize === 'function'
      ? purifier.sanitize(html, {
          USE_PROFILES: { html: true },
          ADD_ATTR: ['target'],
          FORBID_TAGS: options.strict
            ? [...ALWAYS_FORBIDDEN_TAGS, 'style', 'video', 'audio', 'source', 'track', 'svg', 'math']
            : ALWAYS_FORBIDDEN_TAGS,
          FORBID_ATTR: options.strict
            ? ['style', 'srcset', 'poster', 'background', 'xlink:href']
            : [],
        })
      : html;

  const doc = new DOMParser().parseFromString(clean, 'text/html');
  scrubDocument(doc, Boolean(options.strict));

  if (!options.strict) return doc.body?.innerHTML || '';

  doc.querySelectorAll('img').forEach((image) => {
    const src = image.getAttribute('src') || '';
    if (/^(data:|blob:)/i.test(src)) return;
    const alt = image.getAttribute('alt')?.trim();
    if (alt) image.replaceWith(doc.createTextNode(alt));
    else image.remove();
  });
  doc.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href') || '';
    if (/^(data:|blob:|#)/i.test(href)) return;
    anchor.removeAttribute('href');
  });
  return doc.body?.innerHTML || '';
}

export async function markdownToHtml(markdown: string): Promise<string> {
  const { marked } = await import('marked');
  const html = marked.parse(markdown, { async: false, gfm: true, breaks: false });
  return typeof html === 'string' ? html : String(html);
}

export async function htmlToMarkdown(html: string): Promise<string> {
  const { default: TurndownService } = await import('turndown');
  const service = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '_',
  });
  service.remove(['script', 'style', 'noscript']);
  return service.turndown(html).trim();
}

const NL = String.fromCharCode(10);

export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, noscript, template').forEach((node) => node.remove());
  doc.querySelectorAll('br').forEach((node) => node.replaceWith(NL));
  doc.querySelectorAll('p, div, section, article, header, footer, li, tr, h1, h2, h3, h4, h5, h6, blockquote, pre, hr').forEach((node) => {
    node.append(NL + NL);
  });
  return (doc.body?.textContent || '')
    .replaceAll(NL + NL + NL, NL + NL)
    .replace(new RegExp('[ \\t]+' + NL, 'g'), NL)
    .trim();
}

export function textToHtml(text: string): string {
  const normalized = text.replaceAll(String.fromCharCode(13), '').replaceAll(NL, NL);
  const blocks = normalized.split(new RegExp(NL + '{2,}'));
  return blocks
    .map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return '';
      return `<p>${escapeHtml(trimmed).replaceAll(NL, '<br />')}</p>`;
    })
    .filter(Boolean)
    .join(NL);
}

export function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

const DOC_STYLES = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #16130d; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    font-size: 12pt;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }
  .doc { max-width: 820px; margin: 0 auto; padding: 32px 40px; }
  h1, h2, h3, h4, h5, h6 { line-height: 1.2; margin: 1.4em 0 0.5em; font-weight: 650; }
  h1 { font-size: 2em; }
  h2 { font-size: 1.5em; }
  h3 { font-size: 1.25em; }
  p, ul, ol, blockquote, pre, table { margin: 0 0 1em; }
  ul, ol { padding-left: 1.4em; }
  li { margin: 0.2em 0; }
  blockquote { border-left: 3px solid #d8d0bf; padding: 0.1em 0 0.1em 1em; color: #5a5449; }
  code, pre, kbd, samp { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
  pre { background: #f5f2ea; border: 1px solid #e2dbcd; border-radius: 6px; padding: 12px 14px; overflow-wrap: anywhere; white-space: pre-wrap; }
  code { background: #f5f2ea; padding: 0.1em 0.3em; border-radius: 4px; }
  pre code { background: none; padding: 0; }
  img { max-width: 100%; height: auto; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #d8d0bf; padding: 6px 9px; text-align: left; vertical-align: top; }
  th { background: #f5f2ea; }
  hr { border: 0; border-top: 1px solid #d8d0bf; margin: 2em 0; }
  a { color: #b83a13; }
  @page { margin: 18mm; }
  @media print { .doc { max-width: none; padding: 0; } }
`;

export function wrapHtmlDocument(body: string, title = 'Document'): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>${DOC_STYLES}</style>
</head>
<body><main class="doc">${body}</main></body>
</html>`;
}

export function wrapFragment(body: string): string {
  return `<div class="doc">${body}</div>`;
}

export function htmlTitle(html: string, fallback: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const title = doc.querySelector('title')?.textContent?.trim();
  if (title) return title;
  const heading = doc.querySelector('h1')?.textContent?.trim();
  return heading || fallback;
}

export function normalizeHtml(html: string): string {
  if (html.toLowerCase().includes('<html')) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body?.innerHTML || html;
  }
  return html;
}
