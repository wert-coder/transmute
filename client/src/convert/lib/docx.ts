import { strToU8, zipSync } from 'fflate';

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

function xmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

interface RunStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  code?: boolean;
  tiny?: boolean;
}

function runXml(text: string, style: RunStyle = {}): string {
  if (!text) return '';
  const props: string[] = [];
  if (style.bold) props.push('<w:b/>');
  if (style.italic) props.push('<w:i/>');
  if (style.underline) props.push('<w:u w:val="single"/>');
  if (style.code) props.push('<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>');
  if (style.tiny) props.push('<w:sz w:val="18"/>');
  const rPr = props.length ? `<w:rPr>${props.join('')}</w:rPr>` : '';
  return `<w:r>${rPr}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>`;
}

function inlineRuns(node: Node, style: RunStyle = {}): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || '';
    const normalized = text.replaceAll('\u00a0', ' ');
    return normalized ? runXml(normalized, style) : '';
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const element = node as HTMLElement;
  const tag = element.tagName.toLowerCase();
  if (tag === 'br') return '<w:r><w:br/></w:r>';
  if (tag === 'script' || tag === 'style') return '';
  const next: RunStyle = {
    bold: style.bold || tag === 'strong' || tag === 'b',
    italic: style.italic || tag === 'em' || tag === 'i',
    underline: style.underline || tag === 'u',
    code: style.code || tag === 'code' || tag === 'kbd' || tag === 'samp',
    tiny: style.tiny,
  };
  let runs = '';
  for (const child of element.childNodes) runs += inlineRuns(child, next);
  return runs;
}

function paragraph(runs: string, props = ''): string {
  const pPr = props ? `<w:pPr>${props}</w:pPr>` : '';
  return `<w:p>${pPr}${runs || '<w:r><w:t xml:space="preserve"></w:t></w:r>'}</w:p>`;
}

function headingStyle(level: number): string {
  return `<w:pStyle w:val="Heading${level}"/>`;
}

function tableXml(table: HTMLTableElement): string {
  const rows: string[] = [];
  for (const row of Array.from(table.rows)) {
    const cells: string[] = [];
    for (const cell of Array.from(row.cells)) {
      const runs = inlineRuns(cell);
      const span = cell.colSpan > 1
        ? `<w:gridSpan w:val="${Math.min(cell.colSpan, 12)}"/>`
        : '';
      cells.push(
        `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${span}</w:tcPr>${paragraph(runs)}</w:tc>`,
      );
    }
    rows.push(`<w:tr>${cells.join('')}</w:tr>`);
  }
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>
    <w:top w:val="single" w:sz="4" w:color="D8D0BF"/>
    <w:left w:val="single" w:sz="4" w:color="D8D0BF"/>
    <w:bottom w:val="single" w:sz="4" w:color="D8D0BF"/>
    <w:right w:val="single" w:sz="4" w:color="D8D0BF"/>
    <w:insideH w:val="single" w:sz="4" w:color="D8D0BF"/>
    <w:insideV w:val="single" w:sz="4" w:color="D8D0BF"/>
  </w:tblBorders></w:tblPr><w:tblGrid/>${rows.join('')}</w:tbl>`;
}

function blockXml(element: HTMLElement, depth = 0): string {
  const tag = element.tagName.toLowerCase();
  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
    const level = Number(tag.slice(1));
    return paragraph(inlineRuns(element), headingStyle(level));
  }
  if (tag === 'p') {
    return paragraph(inlineRuns(element));
  }
  if (tag === 'ul' || tag === 'ol') {
    const items: string[] = [];
    let index = 1;
    for (const child of Array.from(element.children)) {
      if (child.tagName.toLowerCase() !== 'li') continue;
      let inline = '';
      for (const node of Array.from(child.childNodes)) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          /^(ul|ol)$/i.test((node as HTMLElement).tagName)
        ) {
          continue;
        }
        inline += inlineRuns(node);
      }
      const marker = tag === 'ol' ? `${index}. ` : '\u2022  ';
      const indent = 360 + depth * 360;
      items.push(
        paragraph(runXml(marker) + inline, `<w:ind w:left="${indent}" w:hanging="240"/>`),
      );
      for (const nested of Array.from(child.children)) {
        const nestedTag = nested.tagName.toLowerCase();
        if (nestedTag === 'ul' || nestedTag === 'ol') {
          items.push(blockXml(nested as HTMLElement, depth + 1));
        }
      }
      index += 1;
    }
    return items.join('');
  }
  if (tag === 'blockquote') {
    return paragraph(inlineRuns(element, { italic: true }), '<w:ind w:left="720"/>');
  }
  if (tag === 'pre') {
    const lines = (element.textContent || '').split('\n');
    const runs = lines
      .map((line, i) => `${runXml(line || ' ', { code: true })}${i < lines.length - 1 ? '<w:r><w:br/></w:r>' : ''}`)
      .join('');
    return paragraph(runs, '<w:shd w:val="clear" w:fill="F5F2EA"/><w:spacing w:before="80" w:after="80"/>');
  }
  if (tag === 'table') {
    return tableXml(element as HTMLTableElement);
  }
  if (tag === 'hr') {
    return paragraph(runXml('────────────────', { tiny: true }), '<w:spacing w:before="120" w:after="120"/>');
  }
  if (tag === 'figure' || tag === 'img') {
    return paragraph(runXml(`[${tag === 'img' ? 'Image' : 'Figure'} omitted from DOCX export]`, { italic: true, tiny: true }));
  }
  if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main' || tag === 'header' || tag === 'footer') {
    const blocks = Array.from(element.children).filter((child) =>
      /^(p|div|section|article|h[1-6]|ul|ol|blockquote|pre|table|hr|figure|img)$/i.test(child.tagName),
    );
    if (blocks.length) return blocks.map((child) => blockXml(child as HTMLElement, depth)).join('');
    return paragraph(inlineRuns(element));
  }
  if (element.textContent?.trim()) {
    return paragraph(inlineRuns(element));
  }
  return '';
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="80"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="60"/><w:outlineLvl w:val="3"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading5"><w:name w:val="heading 5"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="220" w:after="60"/><w:outlineLvl w:val="4"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading6"><w:name w:val="heading 6"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="40"/><w:outlineLvl w:val="5"/></w:pPr><w:rPr><w:b/><w:i/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>
</w:styles>`;

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

const DOC_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

export interface DocxOptions {
  title?: string;
  author?: string;
}

export async function buildDocx(html: string, options: DocxOptions = {}): Promise<Blob> {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const body = doc.body;
  const blocks: string[] = [];
  if (body) {
    for (const child of Array.from(body.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent || '';
        if (text.trim()) blocks.push(paragraph(runXml(text.trim())));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        blocks.push(blockXml(child as HTMLElement));
      }
    }
  }
  const title = options.title || doc.querySelector('title')?.textContent?.trim() || 'Document';
  const author = options.author || 'Transmute';
  const now = new Date().toISOString();

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${NS}><w:body>${blocks.join('')}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>
</w:body></w:document>`;

  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${xmlEscape(title)}</dc:title>
  <dc:creator>${xmlEscape(author)}</dc:creator>
  <cp:lastModifiedBy>${xmlEscape(author)}</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;

  const appXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Transmute</Application>
  <AppVersion>1.0</AppVersion>
</Properties>`;

  const zipped = zipSync(
    {
      '[Content_Types].xml': strToU8(CONTENT_TYPES),
      '_rels/.rels': strToU8(ROOT_RELS),
      'word/document.xml': strToU8(documentXml),
      'word/styles.xml': strToU8(STYLES),
      'word/_rels/document.xml.rels': strToU8(DOC_RELS),
      'docProps/core.xml': strToU8(coreXml),
      'docProps/app.xml': strToU8(appXml),
    },
    { level: 6 },
  );
  return new Blob([zipped], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
