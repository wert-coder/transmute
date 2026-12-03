import { Icon, Wordmark } from './Icon';
import type { Theme } from './hooks';
import type { View } from './model';

interface HeaderProps {
  theme: Theme;
  view: View;
  onNavigate: (view: View) => void;
  onToggleTheme: () => void;
}

const NAV: Array<{ id: View; label: string }> = [
  { id: 'convert', label: 'Convert' },
  { id: 'tools', label: 'PDF tools' },
  { id: 'help', label: 'Help' },
];

export function Header({ theme, view, onNavigate, onToggleTheme }: HeaderProps) {
  return (
    <header className="app-header">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app-header-inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate('convert')}
          aria-label="Transmute home"
        >
          <Wordmark />
        </button>

        <nav className="app-nav" aria-label="Main">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={view === item.id ? 'nav-link is-active' : 'nav-link'}
              onClick={() => onNavigate(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <span className="header-privacy">
            <Icon name="shield" size={14} />
            100% local
          </span>
          <button
            type="button"
            className="icon-button theme-toggle"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
