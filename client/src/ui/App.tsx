import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConversionItem, OptionValue, OptionValues } from '../convert/types';
import { defaultOptions, optionsFor } from '../convert/options';
import { extForFile, formatLabel, isKnownFormat } from '../convert/formats';
import {
  availableTargets,
  buildMatrix,
  edgeFor,
  supportedSourceFormats,
} from '../convert/registry';
import { probeAvifSupport } from '../convert/converters/pdf';
import { LIMITS, preflightMessage, warningFor } from '../convert/limits';
import { ConversionRunner } from '../convert/runner';
import { downloadBlob, formatBytes, zipBlob } from '../convert/lib/files';
import type { Notice, PdfTool, View, WorkItem } from './model';
import { defaultTargetFor, dateStamp } from './format';
import { useFileDrop, useTheme } from './hooks';
import { Header } from './Header';
import { Dropzone } from './Dropzone';
import { Notices } from './Notices';
import { PdfToImages } from './PdfToImages';
import { OptionsPanel } from './OptionsPanel';
import { FileCard } from './FileCard';
import { PdfTools } from './PdfTools';
import { Footer, Help } from './Help';
import { Icon, Spinner } from './Icon';

let idCounter = 0;
function uid(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}`;
}

const HOME_PDF_TOOLS: Array<{ id: PdfTool; icon: string; title: string; copy: string }> = [
  { id: 'merge', icon: 'layers', title: 'Merge PDFs', copy: 'Combine files into one PDF' },
  { id: 'split', icon: 'scissors', title: 'Split PDF', copy: 'Extract page ranges' },
  { id: 'rotate', icon: 'refresh', title: 'Rotate PDF', copy: 'Turn pages the right way' },
];

function retarget(item: WorkItem, target: string): WorkItem {
  if (item.target === target) return item;
  return {
    ...item,
    target,
    status: 'ready',
    progress: 0,
    result: undefined,
    error: undefined,
    notes: undefined,
    message: undefined,
    durationMs: undefined,
    startedAt: undefined,
  };
}

function initialView(): View {
  if (typeof window === 'undefined') return 'convert';
  const hash = window.location.hash;
  if (hash === '#pdf-tools' || hash === '#tools') return 'tools';
  if (hash === '#help' || hash === '#formats') return 'help';
  return 'convert';
}

export function App() {
  const { theme, toggle } = useTheme();
  const [view, setView] = useState<View>(initialView);
  const [toolFocus, setToolFocus] = useState<PdfTool | null>(null);
  const [items, setItems] = useState<WorkItem[]>([]);
  const [options, setOptions] = useState<OptionValues>(() => defaultOptions());
  const [notices, setNotices] = useState<Notice[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [packaging, setPackaging] = useState(false);
  const [batch, setBatch] = useState({ done: 0, total: 0 });
  const [matrixVersion, setMatrixVersion] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const [runner] = useState(
    () =>
      new ConversionRunner({
        onUpdate: (item: ConversionItem) => {
          setItems((previous) =>
            previous.map((existing) =>
              existing.id === item.id
                ? { ...item, warning: existing.warning }
                : existing,
            ),
          );
        },
        onBatchProgress: (done, total) => setBatch({ done, total }),
      }),
  );

  const notify = useCallback((text: string, tone: Notice['tone'] = 'info') => {
    const id = uid();
    setNotices((previous) => [{ id, tone, text }, ...previous].slice(0, 4));
    if (tone === 'info' || tone === 'success') {
      window.setTimeout(() => {
        setNotices((previous) => previous.filter((notice) => notice.id !== id));
      }, 7000);
    }
  }, []);

  const navigate = useCallback((next: View) => {
    setToolFocus(null);
    setView(next);
    const hash = next === 'convert' ? 'convert' : next === 'tools' ? 'pdf-tools' : 'help';
    window.history.replaceState(null, '', `#${hash}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPdfTool = useCallback(
    (tool: PdfTool) => {
      navigate('tools');
      setToolFocus(tool);
    },
    [navigate],
  );

  useEffect(() => {
    let alive = true;
    probeAvifSupport().then((supported) => {
      if (!alive || supported) return;
      buildMatrix(true);
      setMatrixVersion((value) => value + 1);
    });
    return () => {
      alive = false;
    };
  }, []);

  const acceptAll = useMemo(() => {
    void matrixVersion;
    const extensions = new Set<string>();
    for (const format of supportedSourceFormats()) extensions.add(format.ext);
    for (const alias of ['jpeg', 'tif', 'yml', 'htm', 'markdown', 'wave']) extensions.add(alias);
    return [...extensions].map((ext) => `.${ext}`).join(',');
  }, [matrixVersion]);

  const addFiles = useCallback(
    (incoming: File[]) => {
      if (!incoming.length) return;
      if (isRunning) {
        notify('A batch is running. Cancel it or wait for it to finish before adding more files.', 'warning');
        return;
      }
      if (items.length >= LIMITS.maxFiles) {
        notify(`The workbench holds ${LIMITS.maxFiles} files at a time. Clear some before adding more.`, 'warning');
        return;
      }

      let slots = LIMITS.maxFiles - items.length;
      let totalBytes = items.reduce((sum, item) => sum + item.file.size, 0);
      const additions: WorkItem[] = [];
      let overflow = 0;

      for (const file of incoming) {
        if (slots <= 0) {
          overflow += 1;
          continue;
        }
        const ext = extForFile(file);
        if (!ext || !isKnownFormat(ext)) {
          notify(`${file.name}: .${ext || '?'} is not a supported input yet.`, 'warning');
          continue;
        }
        if (!availableTargets(ext).length) {
          notify(`${file.name}: no output format is available for .${ext.toUpperCase()} in this browser.`, 'warning');
          continue;
        }
        const preflight = preflightMessage(ext, file.size);
        if (preflight) {
          notify(`${file.name}: ${preflight}`, 'error');
          continue;
        }
        if (totalBytes + file.size > LIMITS.maxTotalBytes) {
          notify(`${file.name}: adding it would push the batch past the 1 GB memory guard.`, 'error');
          continue;
        }
        additions.push({
          id: uid(),
          file,
          from: ext,
          target: defaultTargetFor(ext),
          status: 'ready',
          progress: 0,
          warning: warningFor(ext, file.size) ?? undefined,
        });
        totalBytes += file.size;
        slots -= 1;
      }

      if (overflow > 0) {
        notify(
          `${overflow} file${overflow === 1 ? '' : 's'} skipped: the workbench holds ${LIMITS.maxFiles} files at a time.`,
          'warning',
        );
      }
      if (additions.length) {
        setItems((previous) => [...previous, ...additions]);
      }
    },
    [isRunning, items, notify],
  );

  const dragging = useFileDrop(addFiles);

  const pickFiles = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    input.accept = acceptAll;
    input.click();
  }, [acceptAll]);

  const pickFormat = useCallback((ext: string) => {
    const input = inputRef.current;
    if (!input) return;
    input.accept = `.${ext}`;
    input.click();
  }, []);

  const onInputChange = useCallback(
    (files: FileList | null) => {
      const selected = files ? Array.from(files) : [];
      const input = inputRef.current;
      if (input) {
        input.accept = acceptAll;
        input.value = '';
      }
      if (selected.length) addFiles(selected);
    },
    [acceptAll, addFiles],
  );

  const updateTarget = useCallback((id: string, target: string) => {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? retarget(item, target) : item)),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    if (isRunning) return;
    setItems([]);
    setBatch({ done: 0, total: 0 });
  }, [isRunning]);

  const clearFinished = useCallback(() => {
    if (isRunning) return;
    setItems((previous) => previous.filter((item) => item.status !== 'done'));
  }, [isRunning]);

  const changeOption = useCallback((key: string, value: OptionValue) => {
    setOptions((previous) => ({ ...previous, [key]: value }));
  }, []);

  const pendingItems = useMemo(
    () => items.filter((item) => item.status !== 'done'),
    [items],
  );
  const doneItems = useMemo(
    () => items.filter((item) => item.status === 'done' && item.result),
    [items],
  );
  const errorCount = items.filter((item) => item.status === 'error').length;
  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0);

  const commonTargets = useMemo(() => {
    if (!items.length) return [];
    const first = availableTargets(items[0].from);
    return first.filter((target) =>
      items.every((item) => availableTargets(item.from).includes(target)),
    );
  }, [items]);

  const targetValues = new Set(items.map((item) => item.target));
  const uniformTarget = targetValues.size === 1 ? items[0]?.target ?? '' : '';

  const relevantOptions = useMemo(() => {
    void matrixVersion;
    const keys = new Set<string>();
    for (const item of items) {
      const edge = edgeFor(item.from, item.target);
      edge?.options.forEach((option) => keys.add(option.key));
    }
    return optionsFor([...keys]);
  }, [items, matrixVersion]);

  const applyBatchTarget = useCallback((target: string) => {
    setItems((previous) =>
      previous.map((item) =>
        availableTargets(item.from).includes(target) ? retarget(item, target) : item,
      ),
    );
  }, []);

  const startRun = useCallback(
    async (queue: WorkItem[]) => {
      if (isRunning || !queue.length) return;
      setIsRunning(true);
      setCancelling(false);
      setBatch({ done: 0, total: queue.length });
      try {
        await runner.run(queue, options);
      } finally {
        setIsRunning(false);
        setCancelling(false);
      }
    },
    [isRunning, options, runner],
  );

  const convertAll = useCallback(() => {
    void startRun(pendingItems);
  }, [pendingItems, startRun]);

  const retryItem = useCallback(
    (id: string) => {
      const item = items.find((entry) => entry.id === id);
      if (item) void startRun([item]);
    },
    [items, startRun],
  );

  const cancel = useCallback(() => {
    if (!isRunning) return;
    setCancelling(true);
    runner.cancel();
  }, [isRunning, runner]);

  const downloadItem = useCallback((item: WorkItem) => {
    if (!item.result) return;
    downloadBlob(item.result.blob, item.result.filename);
  }, []);

  const downloadAll = useCallback(async () => {
    const ready = doneItems.filter((item) => item.result);
    if (!ready.length || packaging) return;
    setPackaging(true);
    try {
      if (ready.length === 1) {
        const item = ready[0];
        if (item.result) downloadBlob(item.result.blob, item.result.filename);
        return;
      }
      const entries = [];
      for (const item of ready) {
        if (!item.result) continue;
        entries.push({
          name: item.result.filename,
          data: new Uint8Array(await item.result.blob.arrayBuffer()),
        });
      }
      downloadBlob(zipBlob(entries), `transmute-${dateStamp()}.zip`);
      notify(`Packaged ${entries.length} files into one ZIP.`, 'success');
    } catch (error) {
      notify(
        `Could not build the ZIP. ${(error as Error).message || 'Try downloading files one at a time.'}`,
        'error',
      );
    } finally {
      setPackaging(false);
    }
  }, [doneItems, notify, packaging]);

  const batchPercent = batch.total ? Math.round((batch.done / batch.total) * 100) : 0;
  const allDone = items.length > 0 && pendingItems.length === 0 && doneItems.length > 0;
  const hasActionBar = view === 'convert' && items.length > 0;
  const pendingTargets = new Set(pendingItems.map((item) => item.target));
  const pendingTarget = pendingTargets.size === 1 ? pendingItems[0]?.target ?? '' : '';
  const convertLabel =
    pendingItems.length === 1 && pendingTarget
      ? `Convert to ${formatLabel(pendingTarget)}`
      : pendingTarget
        ? `Convert ${pendingItems.length} files to ${formatLabel(pendingTarget)}`
        : `Convert ${pendingItems.length} file${pendingItems.length === 1 ? '' : 's'}`;

  return (
    <div className={hasActionBar ? 'page has-action-bar' : 'page'} id="top">
      <Header
        theme={theme}
        view={view}
        onNavigate={navigate}
        onToggleTheme={toggle}
      />

      <main id="main">
        {view === 'convert' && (
          <section className="converter" id="workbench">
            {items.length === 0 ? (
              <>
                <div className="home-hero">
                  <div className="hero-copy">
                    <span className="eyebrow">
                      <span className="eyebrow-dot" aria-hidden="true" />
                      Private by design
                    </span>
                    <h1>
                      PDF to images,
                      <span className="hero-line">without the upload.</span>
                    </h1>
                    <p className="hero-lede">
                      Turn every page into a crisp JPG or PNG, then convert documents, images,
                      audio and video in the same private workspace.
                    </p>
                    <ul className="hero-points">
                      <li>
                        <span className="hero-point-icon" aria-hidden="true">
                          <Icon name="shield" size={16} />
                        </span>
                        <span>
                          <strong>100% local</strong>
                          Files never leave your device
                        </span>
                      </li>
                      <li>
                        <span className="hero-point-icon" aria-hidden="true">
                          <Icon name="zap" size={16} />
                        </span>
                        <span>
                          <strong>No account</strong>
                          Open it and start converting
                        </span>
                      </li>
                      <li>
                        <span className="hero-point-icon" aria-hidden="true">
                          <Icon name="clock" size={16} />
                        </span>
                        <span>
                          <strong>Offline-ready</strong>
                          Engines cache after first use
                        </span>
                      </li>
                    </ul>
                    <button
                      type="button"
                      className="hero-link"
                      onClick={() => navigate('help')}
                    >
                      Browse every supported format
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>

                  <div className="hero-widget">
                    <PdfToImages />
                  </div>
                </div>

                <section className="any-convert" aria-labelledby="other-convert-title">
                  <div className="any-convert-copy">
                    <span className="section-kicker">Every other format</span>
                    <h2 id="other-convert-title">Convert another file</h2>
                    <p>
                      Images, documents, spreadsheets, ebooks, audio and video. Add a file, pick
                      an output, and it converts in this tab.
                    </p>
                  </div>
                  <div className="any-convert-action">
                    <Dropzone
                      compact
                      dragging={dragging}
                      disabled={isRunning}
                      onPick={pickFiles}
                      title="Choose files to convert"
                      subtitle="Drag and drop, or browse your device"
                      showCta
                    />
                    <p className="converter-note">
                      Up to {LIMITS.maxFiles} files · {formatBytes(LIMITS.maxFileBytes)} each ·{' '}
                      {formatBytes(LIMITS.maxTotalBytes)} total. PDFs up to{' '}
                      {formatBytes(LIMITS.maxPdfBytes)}; audio and video up to{' '}
                      {formatBytes(LIMITS.maxMediaBytes)}.
                    </p>
                  </div>
                </section>

                <section className="home-tools" aria-labelledby="home-tools-title">
                  <div className="section-head">
                    <div>
                      <span className="section-kicker">PDF toolkit</span>
                      <h2 id="home-tools-title">More PDF tools</h2>
                      <p>Small, focused tools for everyday PDF cleanup.</p>
                    </div>
                    <button
                      type="button"
                      className="button button-secondary button-small"
                      onClick={() => navigate('tools')}
                    >
                      View all
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                  <div className="home-tool-grid">
                    {HOME_PDF_TOOLS.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        className="home-tool"
                        onClick={() => openPdfTool(tool.id)}
                      >
                        <span className="home-tool-icon" aria-hidden="true">
                          <Icon name={tool.icon} size={19} />
                        </span>
                        <span className="home-tool-copy">
                          <strong>{tool.title}</strong>
                          <span>{tool.copy}</span>
                        </span>
                        <Icon name="arrow" size={15} className="home-tool-arrow" />
                      </button>
                    ))}
                  </div>
                </section>

                <div className="home-help">
                  <Icon name="spark" size={16} />
                  <p>
                    Need a specific conversion?{' '}
                    <button type="button" className="link-button" onClick={() => navigate('help')}>
                      See all supported formats
                    </button>
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="workspace-head">
                  <div>
                    <span className="eyebrow">Workspace</span>
                    <h1>Convert files</h1>
                    <p>Pick an output for each file, then run the batch. Nothing leaves this tab.</p>
                  </div>
                  <span className="workspace-meta">
                    {items.length} file{items.length === 1 ? '' : 's'} · {formatBytes(totalBytes)}
                  </span>
                </div>

                <Dropzone
                  compact
                  dragging={dragging}
                  disabled={isRunning}
                  onPick={pickFiles}
                />

                <Notices
                  notices={notices}
                  onDismiss={(id) =>
                    setNotices((previous) => previous.filter((notice) => notice.id !== id))
                  }
                />

                {items.length > 1 && commonTargets.length > 0 && (
                  <div className="format-bar">
                    <div className="format-bar-copy">
                      <strong>Convert all to</strong>
                      <span>Only files that support this format will change.</span>
                    </div>
                    <select
                      value={uniformTarget}
                      disabled={isRunning}
                      onChange={(event) => applyBatchTarget(event.target.value)}
                      aria-label="Convert all files to"
                    >
                      {uniformTarget === '' && (
                        <option value="" disabled>
                          Choose a format
                        </option>
                      )}
                      {commonTargets.map((target) => (
                        <option key={target} value={target}>
                          {formatLabel(target)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <ul className="file-list">
                  {items.map((item) => (
                    <FileCard
                      key={item.id}
                      item={item}
                      busy={isRunning}
                      onTarget={updateTarget}
                      onRemove={removeItem}
                      onDownload={downloadItem}
                      onRetry={retryItem}
                    />
                  ))}
                </ul>

                <OptionsPanel
                  options={relevantOptions}
                  values={options}
                  disabled={isRunning}
                  onChange={changeOption}
                />

                <div className="queue-foot">
                  <p>
                    <Icon name="lock" size={13} />
                    Files stay in this tab until you close it.
                  </p>
                  {!allDone && (
                    <div className="queue-foot-actions">
                      {doneItems.length > 0 && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={clearFinished}
                          disabled={isRunning}
                        >
                          Remove converted
                        </button>
                      )}
                      <button
                        type="button"
                        className="text-button"
                        onClick={clearAll}
                        disabled={isRunning}
                      >
                        Remove all
                      </button>
                    </div>
                  )}
                </div>

                <div className="action-bar" role="region" aria-label="Conversion actions">
                  {isRunning && (
                    <div className="action-progress" aria-hidden="true">
                      <div
                        className="action-progress-fill"
                        style={{ width: `${batchPercent}%` }}
                      />
                    </div>
                  )}

                  <div className="action-bar-inner">
                    <div className="action-status" aria-live="polite">
                      {allDone ? (
                        <>
                          <span className="action-check" aria-hidden="true">
                            <Icon name="check" size={16} />
                          </span>
                          <span className="action-status-copy">
                            <span className="action-title">
                              {doneItems.length} file{doneItems.length === 1 ? '' : 's'} ready
                            </span>
                            <span className="action-sub">
                              Download one file, or save them all as a ZIP.
                            </span>
                          </span>
                        </>
                      ) : (
                        <span className="action-status-copy">
                          <span className="action-title">
                            {isRunning
                              ? `Converting ${batch.done} of ${batch.total}…`
                              : `${items.length} file${items.length === 1 ? '' : 's'} selected`}
                          </span>
                          <span className="action-sub">
                            {isRunning
                              ? 'Keep this tab open until it finishes.'
                              : errorCount > 0
                                ? `${errorCount} failed · Try again`
                                : `${formatBytes(totalBytes)} · Files stay on your device`}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="action-buttons">
                      {isRunning ? (
                        <>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={cancel}
                            disabled={cancelling}
                          >
                            {cancelling ? 'Cancelling…' : 'Cancel'}
                          </button>
                          <button type="button" className="button button-primary" disabled>
                            <Spinner size={15} />
                            Converting…
                          </button>
                        </>
                      ) : allDone ? (
                        <>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={clearAll}
                          >
                            Start over
                          </button>
                          <button
                            type="button"
                            className="button button-primary"
                            onClick={() => void downloadAll()}
                            disabled={packaging}
                          >
                            {packaging ? (
                              <Spinner size={15} />
                            ) : (
                              <Icon name="download" size={16} />
                            )}
                            {doneItems.length === 1
                              ? 'Download'
                              : `Download all (${doneItems.length})`}
                          </button>
                        </>
                      ) : (
                        <>
                          {doneItems.length > 0 && (
                            <button
                              type="button"
                              className="button button-secondary"
                              onClick={() => void downloadAll()}
                              disabled={packaging}
                            >
                              {packaging ? (
                                <Spinner size={15} />
                              ) : (
                                <Icon name="zip" size={15} />
                              )}
                              Download ready
                            </button>
                          )}
                          <button
                            type="button"
                            className="button button-primary"
                            onClick={convertAll}
                            disabled={!pendingItems.length}
                          >
                            {convertLabel}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {view === 'tools' && (
          <PdfTools focus={toolFocus} onOpenImages={() => navigate('convert')} />
        )}

        {view === 'help' && (
          <Help
            version={matrixVersion}
            onPickFormat={(ext) => {
              navigate('convert');
              pickFormat(ext);
            }}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />

      <input
        ref={inputRef}
        id="file-input"
        type="file"
        multiple
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => onInputChange(event.target.files)}
      />

      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay-card">
            <span className="drop-overlay-icon">
              <Icon name="upload" size={26} />
            </span>
            <p>Drop files to add them</p>
            <span>They stay on your device.</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
