import { useState } from 'react';
import { dateKey, dateLabel } from '../lib/model';
import DatePicker from './DatePicker';
import PropertyPicker from './PropertyPicker';
function DateEditor({
  label,
  value,
  save,
}: {
  label: string;
  value: string;
  save: (value: string) => string;
}) {
  const [error, setError] = useState('');
  return (
    <>
      <DatePicker
        label={label}
        value={value}
        onSelect={(next) => setError(save(next))}
      />
      {error && (
        <p
          className="detail-date-error"
          style={{ padding: '0 13px 12px' }}
          role="alert"
        >
          {error}
        </p>
      )}
    </>
  );
}
export default function DateProperty({
  label,
  value,
  onChange,
  overdue = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => string;
  overdue?: boolean;
}) {
  const year = value.slice(0, 4);
  const differentYear = year !== dateKey().slice(0, 4);
  return (
    <PropertyPicker
      label={label}
      tone={!value ? 'is-placeholder' : overdue ? 'is-overdue' : ''}
      value={
        value ? (
          <>
            <span>{dateLabel(value)}</span>
            {differentYear && (
              <span className="property-date-muted">{year}</span>
            )}
          </>
        ) : (
          <span>Установить дату</span>
        )
      }
    >
      {(close) => (
        <DateEditor
          label={label}
          value={value}
          save={(next) => {
            const error = onChange(next);
            if (!error) close();
            return error;
          }}
        />
      )}
    </PropertyPicker>
  );
}
