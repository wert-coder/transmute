import { useMemo, useState } from 'react';
import type { Category } from '../convert/types';
import { CATEGORIES, CATEGORY_ORDER, formatLabel } from '../convert/formats';
import { supportedSourceFormats, targetsFor } from '../convert/registry';
import { CATEGORY_ICON } from './format';
import { Icon } from './Icon';

interface FormatsSectionProps {
  version: number;
  onPickFormat: (ext: string) => void;
}

type Tab = 'all' | Category;

export function FormatsSection({ version, onPickFormat }: FormatsSectionProps) {
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');

  const sources = useMemo(() => {
    void version;
    return supportedSourceFormats()
      .map((format) => ({
        format,
        edges: targetsFor(format.ext),
      }))
      .filter((entry) => entry.edges.length > 0);
  }, [version]);

  const counts = useMemo(() => {
    const map = new Map<Category, number>();
    for (const entry of sources) {
      map.set(entry.format.category, (map.get(entry.format.category) ?? 0) + 1);
    }
    return map;
  }, [sources]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sources.filter((entry) => {
      if (tab !== 'all' && entry.format.category !== tab) return false;
      if (!needle) return true;
      const haystack = [
        entry.format.ext,
        entry.format.label,
        CATEGORIES[entry.format.category].label,
        ...entry.edges.map((edge) => `${edge.to} ${formatLabel(edge.to)}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [sources, tab, query]);

  const grouped = useMemo(() => {
    return CATEGORY_ORDER.map((category) => ({
      category,
      entries: filtered.filter((entry) => entry.format.category === category),
    })).filter((group) => group.entries.length > 0);
  }, [filtered]);

  return (
    <section className="formats" id="formats">
      <div className="formats-head">
        <h2>Supported formats</h2>
        <p>Click a format to choose a file. Every pair listed here is a real converter.</p>
      </div>

      <div className="formats-controls">
        <div className="tabs" role="tablist" aria-label="Format categories">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            className={tab === 'all' ? 'tab is-active' : 'tab'}
            onClick={() => setTab('all')}
          >
            All <span>{sources.length}</span>
          </button>
          {CATEGORY_ORDER.map((category) => {
            const count = counts.get(category) ?? 0;
            if (!count) return null;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={tab === category}
                className={tab === category ? 'tab is-active' : 'tab'}
                onClick={() => setTab(category)}
              >
                {CATEGORIES[category].short} <span>{count}</span>
              </button>
            );
          })}
        </div>
        <label className="search-field">
          <Icon name="search" size={16} />
          <span className="sr-only">Search formats</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search formats"
          />
        </label>
      </div>

      {grouped.length === 0 && (
        <p className="empty-note">No format matches “{query}”. Try a shorter search.</p>
      )}

      <div className="format-groups">
        {grouped.map((group) => (
          <div className="format-group" key={group.category}>
            <div className="format-group-head">
              <Icon name={CATEGORY_ICON[group.category]} size={16} />
              <h3>{CATEGORIES[group.category].label}</h3>
              <span>{group.entries.length}</span>
            </div>
            <div className="format-grid">
              {group.entries.map(({ format, edges }) => (
                <button
                  type="button"
                  className="format-card"
                  key={format.ext}
                  onClick={() => onPickFormat(format.ext)}
                  title={`${format.label}: ${edges.map((edge) => formatLabel(edge.to)).join(', ')}`}
                >
                  <span className="format-ext">.{format.ext}</span>
                  <span className="format-name">{format.label}</span>
                  <span className="format-count">
                    {edges.length} output{edges.length === 1 ? '' : 's'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
