import type { Notice } from './model';
import { Icon } from './Icon';

interface NoticesProps {
  notices: Notice[];
  onDismiss: (id: string) => void;
}

export function Notices({ notices, onDismiss }: NoticesProps) {
  if (!notices.length) return null;
  return (
    <div className="notices" role="status" aria-live="polite">
      {notices.map((notice) => (
        <div key={notice.id} className={`notice notice-${notice.tone}`}>
          <Icon
            name={
              notice.tone === 'success'
                ? 'check'
                : notice.tone === 'info'
                  ? 'spark'
                  : 'alert'
            }
            size={16}
          />
          <p>{notice.text}</p>
          <button
            type="button"
            className="notice-close"
            onClick={() => onDismiss(notice.id)}
            aria-label="Dismiss message"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
