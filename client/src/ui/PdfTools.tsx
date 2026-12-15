import { useEffect, useRef, useState, type DragEvent } from 'react';
import { friendlyError } from '../convert/errors';
import { baseName, bytesToBlob, downloadBlob, formatBytes, zipBlob } from '../convert/lib/files';
import { LIMITS, preflightMessage } from '../convert/limits';
import { mergePdfs, rotatePdf, splitPdf } from '../convert/lib/pdf';
import { dateStamp } from './format';
import type { PdfTool } from './model';
import { Icon, Spinner } from './Icon';

const MAX_MERGE_FILES = 20;

function pdfProblem(file: File): string | null {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    return `${file.name} is not a PDF file.`;
  }
  return preflightMessage('pdf', file.size);
}

function hasFiles(event: DragEvent<HTMLElement>): boolean {
  return Array.from(event.dataTransfer.types).includes('Files');
}

function dropHandlers(
  setDragging: (dragging: boolean) => void,
  onFiles: (files: FileList) => void,
) {
  return {
    onDragEnter(event: DragEvent<HTMLElement>) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    },
    onDragOver(event: DragEvent<HTMLElement>) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      setDragging(true);
    },
    onDragLeave(event: DragEvent<HTMLElement>) {
      if (
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget)
      ) {
        return;
      }
      setDragging(false);
    },
    onDrop(event: DragEvent<HTMLElement>) {
      event.preventDefault();
      setDragging(false);
      if (event.dataTransfer.files.length) onFiles(event.dataTransfer.files);
    },
  };
}

async function runTool(
  setBusy: (busy: boolean) => void,
  setError: (error: string) => void,
  work: () => Promise<void>,
): Promise<void> {
  setBusy(true);
  setError('');
  try {
    await work();
  } catch (error) {
    setError(friendlyError(error));
  } finally {
    setBusy(false);
  }
}

function PdfFileLabel({
  file,
  disabled,
  onClear,
}: {
  file: File;
  disabled: boolean;
  onClear: () => void;
}) {
  return (
    <div className="tool-file-chip">
      <Icon name="file" size={16} />
      <span title={file.name}>{file.name}</span>
      <span className="tool-file-size">{formatBytes(file.size)}</span>
      <button
        type="button"
        className="icon-button tool-file-remove"
        onClick={onClear}
        disabled={disabled}
        aria-label={`Remove ${file.name}`}
        title="Remove"
      >
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

export function PdfTools({
  focus = null,
  onOpenImages,
}: {
  focus?: PdfTool | null;
  onOpenImages?: () => void;
}) {
  const mergeInput = useRef<HTMLInputElement>(null);
  const splitInput = useRef<HTMLInputElement>(null);
  const rotateInput = useRef<HTMLInputElement>(null);

  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [mergeBusy, setMergeBusy] = useState(false);
  const [mergeError, setMergeError] = useState('');
  const [mergeDragging, setMergeDragging] = useState(false);

  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitRanges, setSplitRanges] = useState('1-');
  const [splitBusy, setSplitBusy] = useState(false);
  const [splitError, setSplitError] = useState('');
  const [splitDragging, setSplitDragging] = useState(false);

  const [rotateFile, setRotateFile] = useState<File | null>(null);
  const [rotateAngle, setRotateAngle] = useState('90');
  const [rotatePages, setRotatePages] = useState('');
  const [rotateBusy, setRotateBusy] = useState(false);
  const [rotateError, setRotateError] = useState('');
  const [rotateDragging, setRotateDragging] = useState(false);

  useEffect(() => {
    if (!focus) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`tool-${focus}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focus]);

  const addMergeFiles = (files: FileList | null) => {
    if (!files?.length) return;
    let total = mergeFiles.reduce((sum, file) => sum + file.size, 0);
    let count = mergeFiles.length;
    const seen = new Set(
      mergeFiles.map((file) => `${file.name}:${file.size}:${file.lastModified}`),
    );
    const accepted: File[] = [];
    let problem = '';
    for (const file of Array.from(files)) {
      const key = `${file.name}:${file.size}:${file.lastModified}`;
      if (seen.has(key)) {
        problem ||= `${file.name} is already in the merge list.`;
        continue;
      }
      if (count >= MAX_MERGE_FILES) {
        problem ||= `Up to ${MAX_MERGE_FILES} PDFs can be merged at once.`;
        continue;
      }
      const issue = pdfProblem(file);
      if (issue) {
        problem ||= issue;
        continue;
      }
      if (total + file.size > LIMITS.maxTotalBytes) {
        problem ||= `${file.name}: adding it would push the merge past the 1 GB memory guard.`;
        continue;
      }
      seen.add(key);
      count += 1;
      total += file.size;
      accepted.push(file);
    }
    setMergeError(problem);
    if (!accepted.length) return;
    setMergeFiles((previous) => [...previous, ...accepted]);
  };

  const chooseSinglePdf = (
    file: File | null,
    setFile: (value: File | null) => void,
    setError: (value: string) => void,
  ) => {
    if (!file) return;
    const problem = pdfProblem(file);
    setError(problem ?? '');
    setFile(problem ? null : file);
  };

  const addSinglePdf = (
    files: FileList,
    tool: string,
    setFile: (value: File | null) => void,
    setError: (value: string) => void,
  ) => {
    if (files.length > 1) {
      setError(`Drop one PDF at a time to ${tool}.`);
      return;
    }
    chooseSinglePdf(files[0] ?? null, setFile, setError);
  };

  const merge = () =>
    runTool(setMergeBusy, setMergeError, async () => {
      if (mergeFiles.length < 2) throw new Error('Choose at least two PDFs to merge.');
      const bytes = await mergePdfs(mergeFiles);
      downloadBlob(
        bytesToBlob(bytes, 'application/pdf'),
        `transmute-merged-${dateStamp()}.pdf`,
      );
    });

  const split = () =>
    runTool(setSplitBusy, setSplitError, async () => {
      if (!splitFile) throw new Error('Choose a PDF to split.');
      const outputs = await splitPdf(splitFile, splitRanges);
      if (outputs.length === 1) {
        downloadBlob(bytesToBlob(outputs[0].bytes, 'application/pdf'), outputs[0].name);
        return;
      }
      downloadBlob(
        zipBlob(outputs.map((output) => ({ name: output.name, data: output.bytes }))),
        `transmute-split-${dateStamp()}.zip`,
      );
    });

  const rotate = () =>
    runTool(setRotateBusy, setRotateError, async () => {
      if (!rotateFile) throw new Error('Choose a PDF to rotate.');
      const bytes = await rotatePdf(rotateFile, Number(rotateAngle), rotatePages);
      downloadBlob(
        bytesToBlob(bytes, 'application/pdf'),
        `${baseName(rotateFile.name)}-rotated.pdf`,
      );
    });

  const mergeLabel = mergeFiles.length >= 2 ? `Merge ${mergeFiles.length} PDFs` : 'Merge PDFs';

  return (
    <section className="tools" id="tools" aria-labelledby="tools-title">
      <div className="page-head">
        <span className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          PDF toolkit
        </span>
        <h1 id="tools-title">PDF tools</h1>
        <p>
          Merge, split, or rotate a PDF without sending it anywhere. Need JPG or PNG images?{' '}
          {onOpenImages && (
            <button type="button" className="link-button" onClick={onOpenImages}>
              Use PDF to images
            </button>
          )}
        </p>
      </div>

      <div className="pdf-tools-grid">
        <article className="pdf-tool" id="tool-merge" aria-busy={mergeBusy}>
          <div className="pdf-tool-head">
            <span className="pdf-tool-icon">
              <Icon name="layers" size={20} />
            </span>
            <div>
              <h3>Merge PDFs</h3>
              <p>Join up to {MAX_MERGE_FILES} PDFs in the order shown.</p>
            </div>
          </div>

          <input
            ref={mergeInput}
            id="merge-pdf-input"
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="visually-hidden"
            onChange={(event) => {
              addMergeFiles(event.target.files);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className={`tool-drop${mergeDragging ? ' is-dragging' : ''}`}
            onClick={() => mergeInput.current?.click()}
            disabled={mergeBusy || mergeFiles.length >= MAX_MERGE_FILES}
            data-drop-handled
            {...dropHandlers(setMergeDragging, addMergeFiles)}
          >
            <Icon name="upload" size={18} />
            <span>
              {mergeFiles.length
                ? 'Add more PDFs'
                : 'Choose or drop PDFs'}
            </span>
            <small>They stay in this tab.</small>
          </button>

          {mergeFiles.length > 0 && (
            <ul className="tool-file-list">
              {mergeFiles.map((file) => (
                <li key={`${file.name}:${file.size}:${file.lastModified}`}>
                  <PdfFileLabel
                    file={file}
                    disabled={mergeBusy}
                    onClear={() => setMergeFiles((previous) => previous.filter((entry) => entry !== file))}
                  />
                </li>
              ))}
            </ul>
          )}

          {mergeFiles.length === 0 && (
            <p className="tool-hint">
              Add at least two PDFs. Files are merged in the order shown.
            </p>
          )}

          {mergeError && (
            <p className="tool-error" role="alert">
              <Icon name="alert" size={14} />
              {mergeError}
            </p>
          )}

          <button
            type="button"
            className="button button-primary tool-action"
            onClick={() => void merge()}
            disabled={mergeBusy || mergeFiles.length < 2}
          >
            {mergeBusy ? <Spinner size={16} /> : <Icon name="layers" size={16} />}
            {mergeBusy ? 'Merging…' : mergeLabel}
          </button>
        </article>

        <article className="pdf-tool" id="tool-split" aria-busy={splitBusy}>
          <div className="pdf-tool-head">
            <span className="pdf-tool-icon">
              <Icon name="scissors" size={20} />
            </span>
            <div>
              <h3>Split PDF</h3>
              <p>Extract page ranges into separate PDFs.</p>
            </div>
          </div>

          <input
            ref={splitInput}
            id="split-pdf-input"
            type="file"
            accept=".pdf,application/pdf"
            className="visually-hidden"
            onChange={(event) => {
              chooseSinglePdf(event.target.files?.[0] ?? null, setSplitFile, setSplitError);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className={`tool-drop${splitDragging ? ' is-dragging' : ''}`}
            onClick={() => splitInput.current?.click()}
            disabled={splitBusy}
            data-drop-handled
            {...dropHandlers(setSplitDragging, (files) =>
              addSinglePdf(files, 'Split PDF', setSplitFile, setSplitError),
            )}
          >
            <Icon name="upload" size={18} />
            <span>{splitFile ? 'Choose another PDF' : 'Choose or drop a PDF'}</span>
            <small>{splitFile ? formatBytes(splitFile.size) : 'One file at a time.'}</small>
          </button>

          {splitFile && (
            <div className="tool-file-chip">
              <Icon name="file" size={16} />
              <span title={splitFile.name}>{splitFile.name}</span>
              <button
                type="button"
                className="icon-button tool-file-remove"
                onClick={() => setSplitFile(null)}
                disabled={splitBusy}
                aria-label={`Remove ${splitFile.name}`}
                title="Remove"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          )}

          <label className="tool-field">
            <span>Page ranges</span>
            <input
              type="text"
              value={splitRanges}
              onChange={(event) => setSplitRanges(event.target.value)}
              placeholder="1-3,4-6"
              disabled={splitBusy}
            />
            <small>Comma-separated. Each range becomes its own PDF.</small>
          </label>

          {splitError && (
            <p className="tool-error" role="alert">
              <Icon name="alert" size={14} />
              {splitError}
            </p>
          )}

          <button
            type="button"
            className="button button-primary tool-action"
            onClick={() => void split()}
            disabled={splitBusy || !splitFile || !splitRanges.trim()}
          >
            {splitBusy ? <Spinner size={16} /> : <Icon name="scissors" size={16} />}
            {splitBusy ? 'Splitting…' : 'Split PDF'}
          </button>
        </article>

        <article className="pdf-tool" id="tool-rotate" aria-busy={rotateBusy}>
          <div className="pdf-tool-head">
            <span className="pdf-tool-icon">
              <Icon name="refresh" size={20} />
            </span>
            <div>
              <h3>Rotate PDF</h3>
              <p>Turn all pages or only the ones you choose.</p>
            </div>
          </div>

          <input
            ref={rotateInput}
            id="rotate-pdf-input"
            type="file"
            accept=".pdf,application/pdf"
            className="visually-hidden"
            onChange={(event) => {
              chooseSinglePdf(event.target.files?.[0] ?? null, setRotateFile, setRotateError);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className={`tool-drop${rotateDragging ? ' is-dragging' : ''}`}
            onClick={() => rotateInput.current?.click()}
            disabled={rotateBusy}
            data-drop-handled
            {...dropHandlers(setRotateDragging, (files) =>
              addSinglePdf(files, 'Rotate PDF', setRotateFile, setRotateError),
            )}
          >
            <Icon name="upload" size={18} />
            <span>{rotateFile ? 'Choose another PDF' : 'Choose or drop a PDF'}</span>
            <small>{rotateFile ? formatBytes(rotateFile.size) : 'One file at a time.'}</small>
          </button>

          {rotateFile && (
            <div className="tool-file-chip">
              <Icon name="file" size={16} />
              <span title={rotateFile.name}>{rotateFile.name}</span>
              <button
                type="button"
                className="icon-button tool-file-remove"
                onClick={() => setRotateFile(null)}
                disabled={rotateBusy}
                aria-label={`Remove ${rotateFile.name}`}
                title="Remove"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          )}

          <div className="tool-field-row">
            <label className="tool-field">
              <span>Angle</span>
              <select
                value={rotateAngle}
                onChange={(event) => setRotateAngle(event.target.value)}
                disabled={rotateBusy}
              >
                <option value="90">90° clockwise</option>
                <option value="180">180°</option>
                <option value="270">270° clockwise</option>
              </select>
            </label>
            <label className="tool-field">
              <span>Pages</span>
              <input
                type="text"
                value={rotatePages}
                onChange={(event) => setRotatePages(event.target.value)}
                placeholder="All pages"
                disabled={rotateBusy}
              />
            </label>
          </div>

          {rotateError && (
            <p className="tool-error" role="alert">
              <Icon name="alert" size={14} />
              {rotateError}
            </p>
          )}

          <button
            type="button"
            className="button button-primary tool-action"
            onClick={() => void rotate()}
            disabled={rotateBusy || !rotateFile}
          >
            {rotateBusy ? <Spinner size={16} /> : <Icon name="refresh" size={16} />}
            {rotateBusy ? 'Rotating…' : 'Rotate PDF'}
          </button>
        </article>
      </div>
    </section>
  );
}
