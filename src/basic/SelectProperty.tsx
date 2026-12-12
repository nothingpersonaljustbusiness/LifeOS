import { useState, type ReactNode } from 'react';
import { Check, Search } from 'lucide-react';
import PropertyPicker from './PropertyPicker';
type Option = { id: string; label: string; icon?: ReactNode };
function Options({
  options,
  selected,
  choose,
  search,
}: {
  options: Option[];
  selected: string;
  choose: (id: string) => void;
  search: boolean;
}) {
  const [query, setQuery] = useState('');
  const filtered = options.filter((o) =>
    o.label
      .toLocaleLowerCase('ru')
      .includes(query.trim().toLocaleLowerCase('ru')),
  );
  return (
    <div
      onKeyDown={(e) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
        if (
          e.target instanceof HTMLInputElement &&
          e.key !== 'ArrowDown' &&
          e.key !== 'ArrowUp'
        )
          return;
        e.preventDefault();
        const buttons = Array.from(
          e.currentTarget.querySelectorAll<HTMLButtonElement>(
            '.property-option',
          ),
        );
        const index = buttons.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        const next =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? buttons.length - 1
              : e.key === 'ArrowDown'
                ? (index + 1) % buttons.length
                : (index - 1 + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }}
    >
      {search && (
        <label className="property-search">
          <Search size={14} />
          <input
            data-autofocus
            aria-label="Поиск сотрудника"
            placeholder="Найти сотрудника…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      )}
      <div className="property-options">
        {filtered.map((o) => (
          <button
            key={o.id}
            type="button"
            className="property-option"
            aria-label={o.label}
            aria-pressed={selected === o.id}
            onClick={() => choose(o.id)}
          >
            {o.icon}
            <span>{o.label}</span>
            {selected === o.id && <Check size={14} />}
          </button>
        ))}
        {!filtered.length && (
          <p className="property-options-empty">
            Никого не нашли. Попробуйте другое имя.
          </p>
        )}
      </div>
    </div>
  );
}
export default function SelectProperty({
  label,
  value,
  selected,
  options,
  onChange,
  search = false,
  tone = '',
}: {
  label: string;
  value: ReactNode;
  selected: string;
  options: Option[];
  onChange: (id: string) => void;
  search?: boolean;
  tone?: string;
}) {
  return (
    <PropertyPicker label={label} value={value} tone={tone}>
      {(close) => (
        <Options
          options={options}
          selected={selected}
          search={search}
          choose={(id) => {
            onChange(id);
            close();
          }}
        />
      )}
    </PropertyPicker>
  );
}
