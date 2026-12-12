import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { buildDocx } from './lib/docx';
import { buildEpub, readEpub } from './lib/epub';
import { htmlToMarkdown, htmlToText, sanitizeHtml, textToHtml } from './lib/html';
import { rtfToText } from './converters/office';

function text(bytes: Uint8Array | undefined): string {
  return bytes ? new TextDecoder().decode(bytes) : '';
}

function xmlProblem(xml: string): string {
  // happy-dom tries to fetch stylesheet links while parsing XML, so drop the
  // already-validated chapter stylesheet before checking well-formedness.
  const withoutStylesheet = xml.replace(/<link\b[^>]*>/gi, '');
  const doc = new DOMParser().parseFromString(withoutStylesheet, 'application/xml');
  return doc.querySelector('parsererror')?.textContent?.trim() || '';
}

describe('RTF reader', () => {
  it('keeps text, paragraphs, tabs, escapes and unicode', () => {
    const rtf = String.raw`{\rtf1\ansi\deff0 {\fonttbl {\f0 Times New Roman;}}\f0 Hello\par Second\line line\tab tabbed\par Escaped \{braces\} and backslash \\ and \'e9\par Unicode \u8212? dash}`;
    const output = rtfToText(rtf);
    expect(output).toContain('Hello\nSecond\nline\ttabbed');
    expect(output).toContain('Escaped {braces} and backslash \\ and é');
    expect(output).toContain('Unicode — dash');
    expect(output).not.toContain('fonttbl');
    expect(output).not.toContain('\\par');
  });
});

describe('HTML document helpers', () => {
  it('converts plain text to paragraphs and escapes markup', () => {
    const html = textToHtml('Hello <world>\n\nSecond & final');
    expect(html).toBe('<p>Hello &lt;world&gt;</p>\n<p>Second &amp; final</p>');
  });

  it('extracts readable text from HTML', () => {
    const output = htmlToText('<h1>Title</h1><p>One <strong>two</strong></p><ul><li>A</li><li>B</li></ul>');
    expect(output).toContain('Title');
    expect(output).toContain('One two');
    expect(output).toContain('A');
    expect(output).toContain('B');
  });

  it('converts HTML to markdown', async () => {
    const markdown = await htmlToMarkdown('<h2>Heading</h2><p>Some <em>text</em>.</p>');
    expect(markdown).toContain('## Heading');
    expect(markdown).toContain('_text_');
  });

  it('sanitizes scripts and remote resources in strict mode', async () => {
    const clean = await sanitizeHtml(
      '<p>Safe</p><script>alert(1)</script><img src="https://example.com/x.png" alt="Remote"><a href="https://example.com">link</a>',
      { strict: true },
    );
    expect(clean).toContain('Safe');
    expect(clean).toContain('Remote');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('https://example.com');
    expect(clean).not.toContain('href=');
  });
});

describe('DOCX writer', () => {
  it('writes a valid OOXML package with headings, lists, tables and runs', async () => {
    const blob = await buildDocx(
      '<h1>Title &amp; more</h1><p>Hello <strong>bold</strong> and <em>italic</em>.</p><ul><li>One</li><li>Two<ul><li>Nested</li></ul></li></ul><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><script>alert(1)</script>',
      { title: 'Test document' },
    );
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const documentXml = text(files['word/document.xml']);
    expect(documentXml).toContain('<w:pStyle w:val="Heading1"/>');
    expect(documentXml).toContain('Title &amp; more');
    expect(documentXml).toContain('<w:b/>');
    expect(documentXml).toContain('<w:i/>');
    expect(documentXml).toContain('Nested');
    expect(documentXml).toContain('<w:tbl>');
    expect(documentXml).not.toContain('alert(1)');
    expect(files['word/styles.xml']).toBeTruthy();
    expect(files['[Content_Types].xml']).toBeTruthy();
    expect(text(files['docProps/core.xml'])).toContain('<dc:title>Test document</dc:title>');
  });
});

describe('EPUB writer and reader', () => {
  it('builds a valid EPUB archive and reads it back', async () => {
    const blob = await buildEpub(
      '<h1>Chapter one</h1><p>Local-first &amp; private.</p>',
      { title: 'A small book', author: 'Example' },
    );
    expect(blob.type).toBe('application/epub+zip');
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(text(files.mimetype)).toBe('application/epub+zip');
    expect(files['META-INF/container.xml']).toBeTruthy();
    expect(files['OEBPS/content.opf']).toBeTruthy();
    expect(files['OEBPS/chapter.xhtml']).toBeTruthy();

    const read = await readEpub(blob);
    expect(read.title).toBe('A small book');
    expect(read.html).toContain('Chapter one');
    expect(read.html).toContain('Local-first');
    expect(read.notes.join(' ')).toMatch(/1 chapter/);
  });

  it('writes well-formed XHTML for non-breaking spaces and void elements', async () => {
    const blob = await buildEpub(
      '<p title="a > b">One&nbsp;two<br>three</p><p><wbr></p>' +
        '<table><colgroup><col><col></colgroup><tr><td>A</td><td>B</td></tr></table>',
      { title: 'Well-formed book' },
    );
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const chapter = text(files['OEBPS/chapter.xhtml']);
    expect(xmlProblem(chapter)).toBe('');
    expect(chapter).toContain('One&#160;two');
    expect(chapter).toContain('<br />');
    expect(chapter).toContain('<wbr />');
    expect(chapter).toContain('<col />');

    const read = await readEpub(blob);
    expect(read.html).toContain('One');
  });

  it('embeds charset and base64 SVG images with the right extension', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>';
    const encoded = Buffer.from(svg).toString('base64');
    const blob = await buildEpub(
      `<p>Two icons</p><img src="data:image/svg+xml;charset=utf-8;base64,${encoded}" alt="one"><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}" alt="two">`,
      { title: 'Icons' },
    );
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(text(files['OEBPS/images/image-1.svg'])).toContain('<svg');
    expect(text(files['OEBPS/images/image-2.svg'])).toContain('<svg');
    const opf = text(files['OEBPS/content.opf']);
    expect(opf).toContain('media-type="image/svg+xml"');
    const chapter = text(files['OEBPS/chapter.xhtml']);
    expect(chapter).toContain('src="images/image-1.svg"');
    expect(chapter).toContain('src="images/image-2.svg"');
  });
});
