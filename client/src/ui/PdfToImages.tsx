import { useEffect, useRef, useState, type DragEvent } from 'react';
import { friendlyError } from '../convert/errors';
import { baseName, bytesToBlob, downloadBlob, formatBytes, zipBlob } from '../convert/lib/files';
import { renderPdfPages, type RenderedPage } from '../convert/lib/pdf';
import { preflightMessage } from '../convert/limits';
import { Icon, Spinner } from './Icon';

type OutputFormat = 'jpg' | 'png';

interface PdfImagesResult {
  pages: RenderedPage[];
  base: string;
  format: OutputFormat;
  dpi: number;
}

const FORMATS: Array<{ value: OutputFormat; label: string; hint: string }> = [
  { value: 'jpg', label: 'JPG', hint: 'Smaller files' },
  { value: 'png', label: 'PNG', hint: 'Lossless' },
];

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

function hasFiles(event: DragEvent<HTMLElement>): boolean {
  return Array.from(event.dataTransfer.types).includes('Files');
}

export function PdfToImages() {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<OutputFormat>('jpg');
  const [pages, setPages] = useState('');
  const [dpi, setDpi] = useState('150');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PdfImagesResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const firstPage = result?.pages[0];

  useEffect(() => {
    if (!firstPage) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(bytesToBlob(firstPage.bytes, firstPage.mime));
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [firstPage]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const clearResult = () => {
    setResult(null);
    setError('');
    setProgress(0);
  };

  const pickFile = () => {
    if (!busy) inputRef.current?.click();
  };

  const chooseFile = (files: FileList | File[] | null) => {
    const candidates = files ? Array.from(files) : [];
    const next = candidates.find((candidate) => isPdf(candidate)) ?? candidates[0];
    if (!next) return;
    if (!isPdf(next)) {
      setResult(null);
      setError('Choose a PDF file.');
      return;
    }
    const preflight = preflightMessage('pdf', next.size);
    if (preflight) {
      setResult(null);
      setError(`${next.name}: ${preflight}`);
      return;
    }
    abortRef.current?.abort();
    setFile(next);
    setPages('');
    setDpi('150');
    setPassword('');
    setProgress(0);
    setError('');
    setResult(null);
  };

  const changeFormat = (next: OutputFormat) => {
    if (busy || next === format) return;
    setFormat(next);
    clearResult();
  };

  const changePages = (next: string) => {
    setPages(next);
    clearResult();
  };

  const changeDpi = (next: string) => {
    setDpi(next);
    clearResult();
  };

  const convert = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError('');
    setResult(null);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const rendered = await renderPdfPages(file, {
        pages,
        password: password || undefined,
        dpi: Number(dpi) || 150,
        format,
        quality: format === 'jpg' ? 0.92 : 1,
        signal: controller.signal,
        onProgress: setProgress,
      });
      setResult({
        pages: rendered,
        base: baseName(file.name) || 'document',
        format,
        dpi: Number(dpi) || 150,
      });
      setProgress(1);
    } catch (cause) {
      if (!controller.signal.aborted) setError(friendlyError(cause));
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const cancel = () => {
    abortRef.current?.abort();
  };

  const changeSettings = () => {
    setResult(null);
    setError('');
    setProgress(0);
  };

  const startOver = () => {
    abortRef.current?.abort();
    setFile(null);
    setResult(null);
    setError('');
    setPages('');
    setDpi('150');
    setPassword('');
    setProgress(0);
    if (inputRef.current) inputRef.current.value = '';
  };

  const download = () => {
    if (!result) return;
    if (result.pages.length === 1) {
      const page = result.pages[0];
      downloadBlob(bytesToBlob(page.bytes, page.mime), `${result.base}.${result.format}`);
      return;
    }
    downloadBlob(
      zipBlob(result.pages.map((page) => ({ name: page.name, data: page.bytes }))),
      `${result.base}-images.zip`,
    );
  };

  const pageCount = result?.pages.length ?? 0;
  const resultLabel =
    pageCount === 1
      ? `1 ${result?.format.toUpperCase()} image ready`
      : `${pageCount} ${result?.format.toUpperCase()} images ready`;

  return (
    <section className="pdf-images" id="pdf-to-images" aria-labelledby="pdf-images-title">
      <div className="pdf-images-head">
        <span className="pdf-images-icon" aria-hidden="true">
          <Icon name="image" size={22} />
        </span>
        <div className="pdf-images-copy">
          <div className="pdf-images-title-row">
            <h2 id="pdf-images-title">Start with a PDF</h2>
          </div>
          <p>Every page becomes a separate JPG or PNG. Files stay in this tab.</p>
        </div>
      </div>

      <input
        ref={inputRef}
        id="pdf-images-input"
        type="file"
        accept=".pdf,application/pdf"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          chooseFile(event.target.files);
          event.target.value = '';
        }}
      />

      {!file && (
        <>
          <div
            className={`pdf-images-drop${dragging ? ' is-dragging' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="Choose a PDF to turn into images"
            data-drop-handled
            onClick={pickFile}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                pickFile();
              }
            }}
            onDragEnter={(event) => {
              if (!hasFiles(event)) return;
              event.preventDefault();
              setDragging(true);
            }}
            onDragOver={(event) => {
              if (!hasFiles(event)) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'copy';
              setDragging(true);
            }}
            onDragLeave={(event) => {
              if (
                event.relatedTarget instanceof Node &&
                event.currentTarget.contains(event.relatedTarget)
              ) {
                return;
              }
              setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              chooseFile(event.dataTransfer.files);
            }}
          >
            <span className="pdf-images-drop-icon" aria-hidden="true">
              <Icon name="upload" size={22} />
            </span>
            <span className="pdf-images-drop-copy">
              <strong>Drop a PDF here</strong>
              <span>or choose one from your device</span>
            </span>
            <span className="button button-primary pdf-images-drop-button">Select PDF</span>
          </div>

          <div className="pdf-images-features">
            <span>
              <Icon name="image" size={13} />
              JPG or PNG
            </span>
            <span>
              <Icon name="layers" size={13} />
              Page ranges
            </span>
            <span>
              <Icon name="lock" size={13} />
              Password PDFs
            </span>
          </div>
        </>
      )}

      {file && (
        <div className="pdf-images-file">
          <span className="file-type type-document" aria-hidden="true">
            PDF
          </span>
          <span className="pdf-images-file-copy">
            <strong title={file.name}>{file.name}</strong>
            <span>{formatBytes(file.size)}</span>
          </span>
          <button type="button" className="text-button" onClick={pickFile} disabled={busy}>
            Change
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={startOver}
            disabled={busy}
            aria-label="Remove PDF"
            title="Remove"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      {file && !result && (
        <>
          <div className="pdf-images-controls">
            <div className="format-toggle" role="group" aria-label="Image format">
              {FORMATS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={format === option.value ? 'is-active' : ''}
                  aria-pressed={format === option.value}
                  onClick={() => changeFormat(option.value)}
                  disabled={busy}
                >
                  <strong>{option.label}</strong>
                  <span>{option.hint}</span>
                </button>
              ))}
            </div>

            {busy ? (
              <div className="pdf-images-busy">
                <span>
                  <Spinner size={14} />
                  Rendering pages… {Math.round(progress * 100)}%
                </span>
                <button type="button" className="button button-secondary" onClick={cancel}>
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="button button-primary pdf-images-convert"
                onClick={() => void convert()}
              >
                <Icon name="image" size={16} />
                Convert to {format.toUpperCase()}
              </button>
            )}
          </div>

          {busy && (
            <div
              className="pdf-images-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              aria-label="PDF to images progress"
            >
              <div
                className="pdf-images-progress-fill"
                style={{ width: `${Math.max(3, progress * 100)}%` }}
              />
            </div>
          )}

          <div className="pdf-images-fields">
            <label className="tool-field">
              <span>Pages</span>
              <input
                type="text"
                value={pages}
                onChange={(event) => changePages(event.target.value)}
                placeholder="All pages, or 1-3,5"
                disabled={busy}
              />
              <small>Leave blank for every page.</small>
            </label>
            <label className="tool-field">
              <span>Image quality</span>
              <select
                value={dpi}
                onChange={(event) => changeDpi(event.target.value)}
                disabled={busy}
              >
                <option value="96">Screen · 96 DPI</option>
                <option value="150">Standard · 150 DPI</option>
                <option value="300">Print · 300 DPI</option>
              </select>
              <small>Higher quality means larger files.</small>
            </label>
            <label className="tool-field">
              <span>PDF password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearResult();
                }}
                placeholder="Optional"
                autoComplete="off"
                disabled={busy}
              />
              <small>Only for protected PDFs.</small>
            </label>
          </div>
        </>
      )}

      {!result && error && (
        <p className="tool-error pdf-images-error" role="alert">
          <Icon name="alert" size={15} />
          {error}
        </p>
      )}

      {result && (
        <div className="pdf-images-result" aria-live="polite">
          <div className="pdf-images-result-main">
            {previewUrl ? (
              <img
                className="pdf-images-preview"
                src={previewUrl}
                alt="Preview of the first converted page"
              />
            ) : (
              <span
                className="pdf-images-preview pdf-images-preview-empty"
                aria-hidden="true"
              >
                <Icon name="check" size={22} />
              </span>
            )}
            <div className="pdf-images-result-copy">
              <span className="pdf-images-result-badge">
                <Icon name="check" size={13} />
                Conversion complete
              </span>
              <strong>{resultLabel}</strong>
              <span>
                {file?.name} · {result.format.toUpperCase()} · {result.dpi} DPI ·{' '}
                {pageCount === 1 ? 'ready to download' : 'ZIP download'}
              </span>
              <div className="pdf-images-result-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={changeSettings}
                >
                  Change settings
                </button>
                <button type="button" className="button button-secondary" onClick={startOver}>
                  Start over
                </button>
                <button type="button" className="button button-primary" onClick={download}>
                  <Icon name="download" size={16} />
                  {pageCount === 1 ? 'Download image' : 'Download ZIP'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {file && (
        <p className="pdf-images-footnote">
          <Icon name="lock" size={13} />
          Processed on this device. Nothing is uploaded.
        </p>
      )}
    </section>
  );
}
