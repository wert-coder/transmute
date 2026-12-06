import { useState } from 'react';
import type { OptionDef, OptionValue, OptionValues } from '../convert/types';
import { Icon } from './Icon';

interface OptionsPanelProps {
  options: OptionDef[];
  values: OptionValues;
  disabled: boolean;
  onChange: (key: string, value: OptionValue) => void;
}

function groupOptions(options: OptionDef[]): Array<{ group: string; options: OptionDef[] }> {
  const groups: Array<{ group: string; options: OptionDef[] }> = [];
  for (const option of options) {
    const found = groups.find((entry) => entry.group === option.group);
    if (found) found.options.push(option);
    else groups.push({ group: option.group, options: [option] });
  }
  return groups;
}

export function OptionsPanel({ options, values, disabled, onChange }: OptionsPanelProps) {
  const [open, setOpen] = useState(false);
  if (!options.length) return null;
  const groups = groupOptions(options);

  return (
    <details
      className="options-panel"
      open={open}
      onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}
    >
      <summary>
        <span className="options-summary">More options</span>
        <Icon name="chevron" size={16} className="options-chevron" />
      </summary>
      <div className="options-body">
        {groups.map((group) => (
          <fieldset key={group.group} className="option-group" disabled={disabled}>
            <legend>{group.group}</legend>
            <div className="option-grid">
              {group.options.map((option) => {
                const value = values[option.key] ?? option.default;
                const id = `option-${option.key}`;
                if (option.type === 'toggle') {
                  return (
                    <label className="option option-toggle" htmlFor={id} key={option.key}>
                      <span className="option-copy">
                        <span className="option-label">{option.label}</span>
                        {option.help && <span className="option-help">{option.help}</span>}
                      </span>
                      <span className="switch">
                        <input
                          id={id}
                          type="checkbox"
                          checked={Boolean(value)}
                          onChange={(event) => onChange(option.key, event.target.checked)}
                        />
                        <span className="switch-track" aria-hidden="true">
                          <span className="switch-thumb" />
                        </span>
                      </span>
                    </label>
                  );
                }
                return (
                  <div className="option" key={option.key}>
                    <label className="option-label" htmlFor={id}>
                      {option.label}
                    </label>
                    {option.type === 'select' ? (
                      <select
                        id={id}
                        value={String(value)}
                        onChange={(event) => onChange(option.key, event.target.value)}
                      >
                        {option.choices?.map((choice) => (
                          <option key={choice.value} value={choice.value}>
                            {choice.label}
                            {choice.hint ? ` — ${choice.hint}` : ''}
                          </option>
                        ))}
                      </select>
                    ) : option.type === 'number' ? (
                      <span className="number-wrap">
                        <input
                          id={id}
                          type="number"
                          value={Number(value) || 0}
                          min={option.min}
                          max={option.max}
                          step={option.step}
                          placeholder={option.placeholder}
                          onChange={(event) => {
                            const parsed = Number(event.target.value);
                            const next = Number.isFinite(parsed) ? parsed : option.min ?? 0;
                            onChange(
                              option.key,
                              Math.min(
                                option.max ?? Number.POSITIVE_INFINITY,
                                Math.max(option.min ?? 0, next),
                              ),
                            );
                          }}
                        />
                        {option.unit && <span className="number-unit">{option.unit}</span>}
                      </span>
                    ) : (
                      <input
                        id={id}
                        type={option.secret ? 'password' : 'text'}
                        value={String(value)}
                        placeholder={option.placeholder}
                        autoComplete={option.secret ? 'off' : undefined}
                        onChange={(event) => onChange(option.key, event.target.value)}
                      />
                    )}
                    {option.help && <span className="option-help">{option.help}</span>}
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </details>
  );
}
