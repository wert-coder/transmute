import { useEffect, useState } from 'react';
import { CATEGORIES, categoryFor, formatLabel } from '../convert/formats';
import { targetsFor } from '../convert/registry';
import { formatBytes } from '../convert/lib/files';
import type { WorkItem } from './model';
import { groupedTargets, canPreviewImage } from './format';
import { Icon, Spinner } from './Icon';

interface FileCardProps {
  item: WorkItem;
  busy: boolean;
  onTarget: (id: string, target: string) => void;
  onRemove: (id: string) => void;
  onDownload: (item: WorkItem) => void;
  onRetry: (id: string) => void;
}

function ResultThumb({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  if (!url) return null;
  return <img className="result-thumb" src={url} alt="" loading="lazy" />;
}

function statusLabel(item: WorkItem): string {
  switch (item.status) {
    case 'queued':
      return 'Waiting';
    case 'working':
      return `Converting ${Math.round(item.progress * 100)}%`;
    case 'done':
      return 'Converted';
    case 'error':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return '';
  }
}

export function FileCard({
  item,
  busy,
  onTarget,
  onRemove,
  onDownload,
  onRetry,
}: FileCardProps) {
  const category = categoryFor(item.from);
  const groups = groupedTargets(targetsFor(item.from));
  const isImageResult = Boolean(
    item.result && canPreviewImage(item.result.blob.type),
  );
  const notes = item.notes ?? [];
  const locked = busy && (item.status === 'working' || item.status === 'queued');
  const status = statusLabel(item);

  return (
    <li className={`file-card file-card-${item.status}`}>
      <div className="file-row">
        <div className={`file-type type-${category}`} aria-hidden="true">
          <span>{item.from.toUpperCase()}</span>
        </div>

        <div className="file-copy">
          <span className="file-name" title={item.file.name}>
            {item.file.name}
          </span>
          <span className="file-meta">
            <span>{formatBytes(item.file.size)}</span>
            {status && (
              <>
                <span className="meta-dot" aria-hidden="true" />
                <span className={`status status-${item.status}`}>
                  {item.status === 'working' && <Spinner size={11} />}
                  {item.status === 'done' && <Icon name="check" size={12} />}
                  {status}
                </span>
              </>
            )}
          </span>
        </div>

        <div className="file-target">
          <label className="sr-only" htmlFor={`target-${item.id}`}>
            Convert {item.file.name} to
          </label>
          <span className="target-label" aria-hidden="true">
            Convert to
          </span>
          <select
            id={`target-${item.id}`}
            value={item.target}
            disabled={busy || !groups.length}
            onChange={(event) => onTarget(item.id, event.target.value)}
          >
            {groups.map((group) => (
              <optgroup key={group.category} label={CATEGORIES[group.category].label}>
                {group.edges.map((edge) => (
                  <option key={edge.to} value={edge.to}>
                    {formatLabel(edge.to)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="file-actions">
          {(item.status === 'error' || item.status === 'cancelled') && (
            <button
              type="button"
              className="icon-button"
              onClick={() => onRetry(item.id)}
              disabled={busy}
              aria-label={`Retry ${item.file.name}`}
              title="Retry"
            >
              <Icon name="refresh" size={17} />
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            onClick={() => onRemove(item.id)}
            disabled={busy || locked}
            aria-label={`Remove ${item.file.name}`}
            title="Remove"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      </div>

      {item.warning && item.status !== 'done' && (
        <p className="file-warning">
          <Icon name="alert" size={14} />
          {item.warning}
        </p>
      )}

      {(item.status === 'working' || item.status === 'queued') && (
        <div
          className="progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(item.progress * 100)}
          aria-label={`${item.file.name} conversion progress`}
        >
          <div
            className="progress-fill"
            style={{ width: `${Math.max(3, item.progress * 100)}%` }}
          />
        </div>
      )}

      {item.message && item.status === 'working' && <p className="file-message">{item.message}</p>}

      {item.error && (
        <div className="file-error" role="alert">
          <Icon name="alert" size={16} />
          <p>{item.error}</p>
        </div>
      )}

      {item.status === 'done' && item.result && (
        <div className="file-result">
          <span className="result-check" aria-hidden="true">
            <Icon name="check" size={14} />
          </span>
          {isImageResult && <ResultThumb blob={item.result.blob} />}
          <div className="file-result-copy">
            <span className="result-name">{item.result.filename}</span>
            <span className="result-size">{formatBytes(item.result.blob.size)}</span>
            {notes.length > 0 && (
              <ul className="file-notes">
                {notes.slice(0, 2).map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
            {notes.length > 2 && (
              <details className="notes-more">
                <summary>
                  {notes.length - 2} more note{notes.length - 2 === 1 ? '' : 's'}
                </summary>
                <ul className="file-notes">
                  {notes.slice(2).map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => onDownload(item)}
            aria-label={`Download ${item.result.filename}`}
          >
            <Icon name="download" size={15} />
            Download
          </button>
        </div>
      )}
    </li>
  );
}
