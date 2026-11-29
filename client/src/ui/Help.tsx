import { FormatsSection } from './FormatsSection';
import { Icon } from './Icon';

interface HelpProps {
  version: number;
  onPickFormat: (ext: string) => void;
}

const FAQS = [
  {
    question: 'Where do my files go?',
    answer:
      'Nowhere. Your browser reads the file from your device and converts it in memory. There is no upload step and no server that receives file data.',
  },
  {
    question: 'Why can’t I select text in a PDF made from HTML?',
    answer:
      'HTML-to-PDF draws each page as an image, so the result looks right but the text is not selectable. Use the DOCX or HTML output if you need editable text.',
  },
  {
    question: 'Can it read a scanned PDF?',
    answer:
      'Not yet. Text extraction only works when the PDF already has a text layer. OCR is not included, but PDF-to-image conversion still works for scans.',
  },
  {
    question: 'What are the size limits?',
    answer:
      'Up to 40 files at once, 500 MB per general file, 300 MB per audio or video file and 150 MB per PDF, with a 1 GB total cap. Real limits depend on available memory.',
  },
  {
    question: 'Does it work offline?',
    answer:
      'After the first visit, the app itself is cached. Each conversion engine is cached the first time you use it, so repeat conversions of that kind can work without a network.',
  },
];

export function Help({ version, onPickFormat }: HelpProps) {
  return (
    <section className="help" id="help">
      <div className="page-head">
        <h1>Help</h1>
        <p>How Transmute works, what it supports, and where your files go.</p>
      </div>

      <section className="help-section">
        <h2>How it works</h2>
        <ol className="help-steps">
          <li>
            <strong>Add files.</strong> Drag them into the window or choose them from your device.
          </li>
          <li>
            <strong>Choose an output.</strong> Set one format for every file, or change each file
            individually.
          </li>
          <li>
            <strong>Download.</strong> Save results one at a time, or all together as a ZIP.
          </li>
        </ol>
      </section>

      <FormatsSection version={version} onPickFormat={onPickFormat} />

      <section className="help-section" id="privacy">
        <h2>Privacy</h2>
        <p>
          Transmute is a static website. There is no application server, no account, no analytics
          and no upload endpoint. Files are read locally and passed between converters as Blobs in
          this browser tab.
        </p>
        <p>
          The first audio or video conversion downloads a ~10 MB engine from this site and caches
          it. That request contains no file data.
        </p>
      </section>

      <section className="help-section">
        <h2>Good to know</h2>
        <ul className="help-list">
          <li>Scanned PDFs are not OCR&apos;d. PDF-to-image still works.</li>
          <li>HTML-to-PDF output is visual; the text is not selectable.</li>
          <li>DOCX output is text-focused and does not include images.</li>
          <li>Large audio and video files can take a while in the browser.</li>
          <li>Chrome, Edge and Brave have the widest codec support; Safari and Firefox vary.</li>
        </ul>
      </section>

      <section className="help-section">
        <h2>FAQ</h2>
        <div className="faq-list">
          {FAQS.map((faq) => (
            <details key={faq.question} className="faq-item">
              <summary>
                <span>{faq.question}</span>
                <Icon name="chevron" size={16} className="faq-icon" />
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <span className="footer-note">
          <Icon name="lock" size={13} />
          Files stay on your device
        </span>
        <span>Transmute · MIT licensed</span>
      </div>
    </footer>
  );
}
