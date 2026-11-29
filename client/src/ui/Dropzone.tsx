import { Icon } from './Icon';

interface DropzoneProps {
  compact: boolean;
  dragging: boolean;
  disabled: boolean;
  onPick: () => void;
  title?: string;
  subtitle?: string;
  showCta?: boolean;
}

export function Dropzone({
  compact,
  dragging,
  disabled,
  onPick,
  title,
  subtitle,
  showCta = false,
}: DropzoneProps) {
  const resolvedTitle =
    title ??
    (dragging
      ? 'Drop files to add them'
      : compact
        ? 'Add more files'
        : 'Select files to convert');
  const resolvedSubtitle =
    subtitle ??
    (compact ? 'Drag and drop, or choose from your device' : 'or drag and drop them here');

  return (
    <div
      className={`dropzone${compact ? ' dropzone-compact' : ''}${dragging ? ' is-dragging' : ''}${disabled ? ' is-disabled' : ''}`}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label="Add files. Drop files here, paste them, or open the file picker."
      onClick={() => {
        if (!disabled) onPick();
      }}
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onPick();
        }
      }}
    >
      <span className="dropzone-icon" aria-hidden="true">
        <Icon name={compact ? 'plus' : 'upload'} size={compact ? 18 : 22} />
      </span>
      <span className="dropzone-copy">
        <span className="dropzone-title">{resolvedTitle}</span>
        <span className="dropzone-sub">{resolvedSubtitle}</span>
      </span>
      {compact && showCta && (
        <span className="dropzone-cta" aria-hidden="true">
          Choose files
          <Icon name="arrow" size={15} />
        </span>
      )}
      {!compact && (
        <>
          <span className="button button-primary dropzone-button">Select files</span>
          <span className="dropzone-formats">
            Images, PDFs, documents, spreadsheets, ebooks, audio and video
          </span>
        </>
      )}
    </div>
  );
}
