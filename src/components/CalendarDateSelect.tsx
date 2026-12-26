import { useMemo } from 'react';
import { getDaysInMonth, isValidStrictCalendarDate, MONTHS_EN, MONTHS_HI } from '../lib/validation.ts';
import type { Lang } from '../types.ts';

interface CalendarDateSelectProps {
  value: string; // YYYY-MM-DD
  onChange: (nextISO: string) => void;
  minDate?: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
  lang: Lang;
  required?: boolean;
  label?: string;
  id?: string;
}

export function CalendarDateSelect({
  value,
  onChange,
  minDate,
  maxDate,
  lang,
  label,
  id,
}: CalendarDateSelectProps) {
  const today = new Date();
  const currentYear = today.getFullYear();

  const minYear = minDate && isValidStrictCalendarDate(minDate) ? Number(minDate.slice(0, 4)) : currentYear;
  const maxYear = maxDate && isValidStrictCalendarDate(maxDate) ? Number(maxDate.slice(0, 4)) : currentYear + 8;

  const parsed = useMemo(() => {
    if (value && isValidStrictCalendarDate(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return { year: y, month: m, day: d };
    }
    return { year: 0, month: 0, day: 0 };
  }, [value]);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = minYear; y <= Math.max(minYear, maxYear); y++) {
      arr.push(y);
    }
    return arr;
  }, [minYear, maxYear]);

  const maxDay = parsed.year > 0 && parsed.month >= 1 && parsed.month <= 12
    ? getDaysInMonth(parsed.year, parsed.month)
    : 31;

  const months = lang === 'hi' ? MONTHS_HI : MONTHS_EN;

  const emitDate = (y: number, m: number, d: number) => {
    if (y === 0 || m < 1 || m > 12 || d < 1) {
      onChange('');
      return;
    }
    const clampedDay = Math.min(d, getDaysInMonth(y, m));
    const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
    onChange(iso);
  };

  const outOfRange =
    Boolean(value) &&
    isValidStrictCalendarDate(value) &&
    ((minDate && value < minDate) || (maxDate && value > maxDate));

  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-slate-700">
          {label}
        </label>
      )}
      <div className="grid grid-cols-3 gap-1.5" id={id}>
        <select
          aria-label="Day"
          value={parsed.day || ''}
          onChange={(e) => emitDate(parsed.year || minYear, parsed.month || 1, Number(e.target.value))}
          className={`rounded-md border bg-white px-2 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none ${
            outOfRange ? 'border-red-500 bg-red-50' : 'border-slate-300'
          }`}
        >
          <option value="">{lang === 'hi' ? 'दिन' : 'Day'}</option>
          {Array.from({ length: maxDay }, (_, i) => i + 1).map((dayNum) => (
            <option key={dayNum} value={dayNum}>
              {String(dayNum).padStart(2, '0')}
            </option>
          ))}
        </select>

        <select
          aria-label="Month (1-12)"
          value={parsed.month || ''}
          onChange={(e) => emitDate(parsed.year || minYear, Number(e.target.value), parsed.day || 1)}
          className={`rounded-md border bg-white px-2 py-2 text-xs focus:border-blue-600 focus:outline-none ${
            outOfRange ? 'border-red-500 bg-red-50' : 'border-slate-300'
          }`}
        >
          <option value="">{lang === 'hi' ? 'महीना' : 'Month'}</option>
          {months.map((mName, idx) => (
            <option key={mName} value={idx + 1}>
              {String(idx + 1).padStart(2, '0')} - {mName.slice(0, 3)}
            </option>
          ))}
        </select>

        <select
          aria-label="Year"
          value={parsed.year || ''}
          onChange={(e) => emitDate(Number(e.target.value), parsed.month || 1, parsed.day || 1)}
          className={`rounded-md border bg-white px-2 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none ${
            outOfRange ? 'border-red-500 bg-red-50' : 'border-slate-300'
          }`}
        >
          <option value="">{lang === 'hi' ? 'वर्ष' : 'Year'}</option>
          {years.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
      </div>
      {value && isValidStrictCalendarDate(value) && (
        <div className={`text-[11px] font-mono tabular-nums ${outOfRange ? 'text-red-700' : 'text-slate-500'}`}>
          {value}
          {outOfRange && minDate && value < minDate ? ` (must be on or after ${minDate})` : ''}
          {outOfRange && maxDate && value > maxDate ? ` (must be on or before ${maxDate})` : ''}
        </div>
      )}
    </div>
  );
}
