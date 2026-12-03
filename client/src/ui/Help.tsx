import { FormatsSection } from './FormatsSection';
import { Icon, Wordmark } from './Icon';
import type { View } from './model';

interface HelpProps {
  version: number;
  onPickFormat: (ext: string) => void;
}

const TOC: Array<{ id: string; label: string }> = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'formats', label: 'Supported formats' },
  { id: 'good-to-know', label: 'Good to know' },
  { id: 'faq', label: 'FAQ' },
];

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

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function Help({ version, onPickFormat }: HelpProps) {
  return (
    <section className="help" id="help">
      <div className="help-hero">
        <span className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          Help center
        </span>
        <h1>Help &amp; privacy</h1>
        <p>
          How Transmute works, what it supports, and why your files never leave this browser
          tab.
        </p>
        <div className="help-badges">
          <span>
            <Icon name="lock" size={14} />
            No uploads
          </span>
          <span>
            <Icon name="shield" size={14} />
            No account
          </span>
          <span>
            <Icon name="clock" size={14} />
            Offline after first load
          </span>
        </div>
      </div>

      <div className="help-layout">
        <aside className="help-aside">
          <nav className="help-toc" aria-label="On this page">
            <span className="help-toc-title">On this page</span>
            {TOC.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="help-aside-note">
            <span className="help-aside-note-icon" aria-hidden="true">
              <Icon name="lock" size={16} />
            </span>
            <strong>Private by architecture</strong>
            <p>No account, no analytics and no upload endpoint.</p>
          </div>
        </aside>

        <div className="help-body">
          <section className="help-section" id="how-it-works">
            <span className="section-kicker">Basics</span>
            <h2>How it works</h2>
            <ol className="help-steps">
              <li>
                <strong>Add files.</strong> Drag them into the window, paste them, or choose them
                from your device.
              </li>
              <li>
                <strong>Choose an output.</strong> Set one format for every file, or change each
                file individually.
              </li>
              <li>
                <strong>Download.</strong> Save results one at a time, or all together as a ZIP.
              </li>
            </ol>
          </section>

          <section className="help-section" id="privacy">
            <span className="section-kicker">Security</span>
            <h2>Privacy</h2>
            <p>
              Transmute is a static website. There is no application server, no account, no
              analytics and no upload endpoint. Files are read locally and passed between
              converters as Blobs in this browser tab.
            </p>
            <p>
              The first audio or video conversion downloads a ~10 MB engine from this site and
              caches it. That request contains no file data.
            </p>
          </section>

          <FormatsSection version={version} onPickFormat={onPickFormat} />

          <section className="help-section" id="good-to-know">
            <span className="section-kicker">Limits</span>
            <h2>Good to know</h2>
            <ul className="help-list">
              <li>Scanned PDFs are not OCR&apos;d. PDF-to-image still works.</li>
              <li>HTML-to-PDF output is visual; the text is not selectable.</li>
              <li>DOCX output is text-focused and does not include images.</li>
              <li>Large audio and video files can take a while in the browser.</li>
              <li>
                Chrome, Edge and Brave have the widest codec support; Safari and Firefox vary.
              </li>
            </ul>
          </section>

          <section className="help-section" id="faq">
            <span className="section-kicker">Answers</span>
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
        </div>
      </div>
    </section>
  );
}

export function Footer({ onNavigate }: { onNavigate: (view: View) => void }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Wordmark />
          <p>Private file conversion, right in your browser.</p>
        </div>

        <nav className="footer-nav" aria-label="Footer">
          <a
            href="#convert"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('convert');
            }}
          >
            Convert
          </a>
          <a
            href="#pdf-tools"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('tools');
            }}
          >
            PDF tools
          </a>
          <a
            href="#help"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('help');
            }}
          >
            Help
          </a>
          <a
            href="https://github.com/wert-coder/transmute"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </nav>

        <div className="footer-meta">
          <span className="footer-note">
            <Icon name="lock" size={13} />
            Files stay on your device
          </span>
          <span>MIT licensed</span>
        </div>
      </div>
    </footer>
  );
}
