import { Check, Wrench, User } from 'lucide-react';
import type { Lang, SeatInfo } from '../types.ts';
import { t } from '../i18n/translations.ts';

interface SeatMapProps {
  seats: SeatInfo[];
  lang: Lang;
  selectedSeatId?: number | null;
  onSelectSeat?: (seat: SeatInfo) => void;
  readOnly?: boolean;
  showPassengerNames?: boolean;
}

export function SeatMap({
  seats,
  lang,
  selectedSeatId = null,
  onSelectSeat,
  readOnly = false,
  showPassengerNames = false,
}: SeatMapProps) {
  const rowNumbers = [...new Set(seats.map((s) => s.rowNumber))].sort((a, b) => a - b);

  const renderSeat = (seat: SeatInfo) => {
    const isSelected = selectedSeatId === seat.id;
    const isOccupied = seat.status === 'occupied';
    const isDamaged = seat.status === 'damaged';
    const isAvailable = seat.status === 'available';

    const clickable = Boolean(onSelectSeat) && (showPassengerNames ? true : !readOnly && isAvailable);

    let cls =
      'relative flex flex-col items-start justify-between p-2.5 min-h-[60px] min-w-[78px] rounded-md border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

    if (isSelected) {
      cls += ' bg-blue-700 border-blue-800 text-white';
    } else if (isDamaged) {
      cls += ' bg-red-50 border-red-200 text-red-900';
    } else if (isOccupied) {
      cls += ' bg-slate-100 border-slate-300 text-slate-700';
    } else {
      cls += ' bg-white border-slate-300 text-slate-900 hover:border-blue-600 hover:bg-blue-50';
    }

    if (!clickable) cls += ' cursor-default opacity-90';
    else cls += ' cursor-pointer';

    const sideText = seat.side === 'Left' ? t(lang, 'leftSide') : t(lang, 'rightSide');
    const locationLabel =
      seat.seatLocation || `${sideText} – ${t(lang, 'row')} ${seat.rowNumber} – ${t(lang, 'seat')} ${seat.seatNumber}`;
    const titleText = `${locationLabel} — ${
      isDamaged ? t(lang, 'damaged') : isOccupied ? t(lang, 'occupied') : t(lang, 'available')
    }${seat.passenger ? ` (${seat.passenger.fullName})` : ''}${seat.damageNote ? ` · ${seat.damageNote}` : ''}`;

    return (
      <button
        key={seat.id}
        type="button"
        disabled={!clickable}
        onClick={() => onSelectSeat?.(seat)}
        title={titleText}
        className={cls}
      >
        <div className="flex w-full items-center justify-between gap-1">
          <span className="font-mono text-xs font-semibold tabular-nums">{seat.label}</span>
          {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
          {!isSelected && isDamaged && <Wrench className="w-3.5 h-3.5 shrink-0 text-red-600" />}
          {!isSelected && isOccupied && <User className="w-3.5 h-3.5 shrink-0 text-slate-500" />}
        </div>
        <span
          className={`text-[11px] leading-tight truncate max-w-full ${
            isSelected ? 'text-blue-100' : isDamaged ? 'text-red-700' : 'text-slate-500'
          }`}
        >
          {showPassengerNames && seat.passenger
            ? seat.passenger.fullName.split(' ')[0]
            : isDamaged
              ? t(lang, 'damaged')
              : isOccupied
                ? t(lang, 'occupied')
                : `S${seat.seatNumber} · ${t(lang, 'available')}`}
        </span>
      </button>
    );
  };

  if (seats.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
        {t(lang, 'noData')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-sm bg-white border border-slate-400" />
          {t(lang, 'available')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-sm bg-slate-200 border border-slate-400" />
          {t(lang, 'occupied')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-sm bg-red-100 border border-red-300" />
          {t(lang, 'damaged')}
        </span>
        {!readOnly && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm bg-blue-700 border border-blue-800" />
            {lang === 'hi' ? 'चयनित' : 'Selected'}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="inline-block min-w-full rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 text-xs font-medium text-slate-500">
            <span>{t(lang, 'leftSide')} (Seats 1–2)</span>
            <span className="font-mono text-slate-700">{t(lang, 'frontDriver')}</span>
            <span>{t(lang, 'rightSide')} (Seats 5–6)</span>
          </div>

          <div className="space-y-2.5">
            {rowNumbers.map((rowNum) => {
              const leftSeats = seats
                .filter((s) => s.rowNumber === rowNum && s.side === 'Left')
                .sort((a, b) => a.seatNumber - b.seatNumber);
              const rightSeats = seats
                .filter((s) => s.rowNumber === rowNum && s.side === 'Right')
                .sort((a, b) => a.seatNumber - b.seatNumber);

              return (
                <div key={rowNum} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    {leftSeats.map(renderSeat)}
                  </div>
                  <div className="flex flex-col items-center px-2 text-xs font-mono text-slate-400 shrink-0 tabular-nums">
                    <span>R{rowNum}</span>
                    <span className="text-[10px]">{t(lang, 'aisle')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {rightSeats.map(renderSeat)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
