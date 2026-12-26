import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, Bus, Check, Clock, Edit3, Phone, Plus, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import type { AppUser, DriverPanelData, Lang, RouteInfo, StopInfo } from '../types.ts';
import { apiFetch } from '../lib/authClient.ts';
import { formatRoleLabel, formatStatusLabel, t } from '../i18n/translations.ts';
import { GroupChat } from './GroupChat.tsx';

interface DriverPanelProps {
  user: AppUser;
  lang: Lang;
}

export function DriverPanel({ user, lang }: DriverPanelProps) {
  const [data, setData] = useState<DriverPanelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Operational Route Editor state (only for assigned routes)
  const [editingRouteId, setEditingRouteId] = useState<number | null>(null);
  const [editDepTime, setEditDepTime] = useState('');
  const [editArrTime, setEditArrTime] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editStops, setEditStops] = useState<
    { id?: number; name: string; nameHi: string; landmark: string; arrivalTime: string }[]
  >([]);
  const [savingRoute, setSavingRoute] = useState(false);

  const loadPanel = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/driver/panel');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to load driver panel.');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load driver panel.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPanel();
  }, []);

  const handleMarkRead = async (notifId: number) => {
    const res = await apiFetch(`/api/notifications/${notifId}/read`, { method: 'PATCH' });
    if (res.ok) await loadPanel();
  };

  const handleSendGroupMessage = async (routeId: number, category: string, message: string) => {
    const busId = data?.assignedBuses.find((b) => b.routeId === routeId)?.id ?? null;
    const res = await apiFetch(`/api/groups/${routeId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ category, message, busId }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to send message.');
    await loadPanel();
  };

  const openRouteEditor = (route: RouteInfo, stops: StopInfo[]) => {
    setToast('');
    setError('');
    setEditingRouteId(route.id);
    setEditDepTime(route.departureTime || stops[0]?.arrivalTime || '07:30');
    setEditArrTime(route.arrivalTime || stops[stops.length - 1]?.arrivalTime || '08:15');
    setEditReason(route.operationalNote || '');
    setEditStops(
      stops.map((s) => ({
        id: s.id,
        name: s.name,
        nameHi: s.nameHi || '',
        landmark: s.landmark || '',
        arrivalTime: s.arrivalTime,
      })),
    );
  };

  const moveStop = (index: number, dir: -1 | 1) => {
    const next = [...editStops];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setEditStops(next);
  };

  const handleSaveOperationalRoute = async (routeId: number) => {
    setSavingRoute(true);
    setError('');
    setToast('');
    try {
      const cleanedStops = editStops
        .map((s) => ({
          ...(s.id ? { id: s.id } : {}),
          name: s.name.trim(),
          nameHi: s.nameHi.trim(),
          landmark: s.landmark.trim(),
          arrivalTime: s.arrivalTime.trim(),
        }))
        .filter((s) => s.name.length >= 2 && s.arrivalTime.length >= 3);

      if (cleanedStops.length === 0) {
        throw new Error('Please keep at least one stop with a valid name and timing.');
      }

      const res = await apiFetch(`/api/driver/routes/${routeId}/operational`, {
        method: 'PUT',
        body: JSON.stringify({
          departureTime: editDepTime.trim(),
          arrivalTime: editArrTime.trim(),
          reason: editReason.trim() || 'Operational timing update',
          stops: cleanedStops,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update operational route.');
      setEditingRouteId(null);
      setToast(
        `${json.summary} (${json.notifiedPassengers} passenger${json.notifiedPassengers === 1 ? '' : 's'} notified & logged for Admin review.)`,
      );
      await loadPanel();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save route update.');
    } finally {
      setSavingRoute(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        {t(lang, 'loading')}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        {error || 'No driver profile assigned.'}
      </div>
    );
  }

  const unreadCount = data.notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t(lang, 'driverPanelTitle')}
          </h2>
          <p className="text-sm text-slate-600">{t(lang, 'driverPanelSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={loadPanel}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-2">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-xs text-blue-900 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
        <span>
          <strong>Driver Route Permission:</strong> You may update operational stops, stop order, timings, and temporary notes only for your assigned bus. Admin reviews all updates and retains full control.
        </span>
      </div>

      {/* Profile & Assigned Bus */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-4">
            {data.driver.photoUrl ? (
              <img
                src={data.driver.photoUrl}
                alt={data.driver.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center font-semibold text-slate-500">
                {data.driver.name[0]}
              </div>
            )}
            <div>
              <h3 className="text-lg font-semibold text-slate-900">{data.driver.name}</h3>
              <div className="text-xs font-mono text-slate-500 tabular-nums">
                {data.driver.employeeCode} · {data.driver.experienceYears} yrs exp
              </div>
            </div>
          </div>
          <div className="space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">{t(lang, 'phone')}</span>
              <span className="font-mono text-slate-900 tabular-nums inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                {data.driver.phone}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">License</span>
              <span className="font-mono text-slate-900 tabular-nums">{data.driver.licenseNumber}</span>
            </div>
          </div>

        </div>

        <div className="lg:col-span-8 space-y-4">
          {data.assignedBuses.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No bus has been assigned to your driver account yet. Admin will assign your bus and route shortly.
            </div>
          ) : (
            data.assignedBuses.map((b) => (
              <div
                key={b.id}
                className="rounded-lg border border-slate-200 bg-white overflow-hidden grid grid-cols-1 md:grid-cols-5"
              >
                <div className="md:col-span-2 bg-slate-100 min-h-[160px]">
                  {b.photoUrl ? (
                    <img
                      src={b.photoUrl}
                      alt={b.busNumber}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover min-h-[160px]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Bus className="w-10 h-10" />
                    </div>
                  )}
                </div>
                <div className="md:col-span-3 p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500">{t(lang, 'assignedBus')}</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-900 px-2.5 py-1 font-mono text-sm font-bold text-white tabular-nums">
                        {b.busNumber}
                      </span>
                      <span className="rounded border border-amber-400 bg-amber-300 px-2.5 py-1 font-mono text-xs font-bold text-slate-950 tabular-nums">
                        {b.vehicleNumberPlate || b.vehicleId}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                          b.campusStatus === 'Entered Campus'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.campusStatus === 'Left Campus'
                              ? 'bg-slate-200 text-slate-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {b.campusStatus || 'Not Yet Entered'}
                      </span>
                    </div>
                    <div className="text-sm text-slate-600">
                      {b.modelName} · {b.route?.routeCode} {b.route?.name}
                    </div>
                    {(b.campusEnteredAt || b.campusExitedAt) && (
                      <div className="text-[11px] font-mono text-slate-500">
                        {b.campusEnteredAt ? `Entered: ${new Date(b.campusEnteredAt).toLocaleString()}` : ''}
                        {b.campusEnteredAt && b.campusExitedAt ? ' · ' : ''}
                        {b.campusExitedAt ? `Left: ${new Date(b.campusExitedAt).toLocaleString()}` : ''}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-3 text-sm">
                    <div>
                      <div className="text-xs text-slate-500">{t(lang, 'capacity')}</div>
                      <div className="font-mono font-semibold tabular-nums">{b.totalSeats}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">{t(lang, 'occupied')}</div>
                      <div className="font-mono font-semibold tabular-nums">{b.occupiedSeats}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">{t(lang, 'available')}</div>
                      <div className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {b.availableSeats}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Driver Notifications */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Bell className="w-4 h-4 text-slate-600" />
            {t(lang, 'notifications')}
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">{unreadCount} unread</span>
        </div>
        <div className="divide-y divide-slate-100">
          {data.notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">{t(lang, 'noData')}</div>
          ) : (
            data.notifications.map((n) => (
              <div
                key={n.id}
                className={`px-5 py-3.5 flex flex-wrap items-start justify-between gap-3 ${
                  n.isRead ? 'bg-white' : 'bg-blue-50/50'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                  <p className="text-sm text-slate-600">{n.message}</p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {t(lang, 'markRead')}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Route Details, Operational Editor & Group Chat */}
      {data.routes.map((rt) => {
        const isEditing = editingRouteId === rt.route.id;
        const assignedBus = data.assignedBuses.find((b) => b.routeId === rt.route.id);
        return (
        <div key={rt.route.id} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {t(lang, 'stopSequence')} · {rt.route.routeCode}
                    {assignedBus ? ` (${assignedBus.busNumber} · ${assignedBus.vehicleNumberPlate || assignedBus.vehicleId})` : ''}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    <span>
                      Dep {rt.route.departureTime || rt.stops[0]?.arrivalTime || '—'} → Arr {rt.route.arrivalTime || rt.stops[rt.stops.length - 1]?.arrivalTime || '—'}
                    </span>
                  </div>
                </div>
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={() => openRouteEditor(rt.route, rt.stops)}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Manage Route &amp; Timings
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingRouteId(null)}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                )}
              </div>

              {!isEditing ? (
                <>
                  {rt.route.operationalNote && (
                    <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-100 text-xs text-amber-900">
                      <strong>Operational Note:</strong> {rt.route.operationalNote}
                      {rt.route.lastUpdatedBy ? ` (by ${rt.route.lastUpdatedBy})` : ''}
                    </div>
                  )}
                  <ol className="divide-y divide-slate-100">
                    {rt.stops.map((st) => (
                      <li key={st.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-medium text-slate-900">
                            {st.sequenceOrder}. {st.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {st.landmark}
                            {st.distanceKm !== undefined ? ` · ${st.distanceKm.toFixed(1)} km` : ''}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          {st.arrivalTime}
                        </span>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <div className="p-4 space-y-3 bg-blue-50/30">
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label>
                      <span className="font-medium text-slate-700">Departure Time</span>
                      <input
                        value={editDepTime}
                        onChange={(e) => setEditDepTime(e.target.value)}
                        placeholder="07:20"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </label>
                    <label>
                      <span className="font-medium text-slate-700">Expected Final Arrival</span>
                      <input
                        value={editArrTime}
                        onChange={(e) => setEditArrTime(e.target.value)}
                        placeholder="08:15"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </label>
                  </div>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Reason / Temporary Operational Note</span>
                    <input
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      placeholder="e.g. Heavy traffic near Palasia, +10 min delay"
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">Stops &amp; Stop-Wise Timings</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditStops((prev) => [
                            ...prev,
                            { name: '', nameHi: '', landmark: '', arrivalTime: editArrTime || '08:00' },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
                      >
                        <Plus className="w-3 h-3" /> Add Stop
                      </button>
                    </div>
                    {editStops.map((st, idx) => (
                      <div key={st.id ?? `new-${idx}`} className="rounded-md border border-slate-200 bg-white p-2.5 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono text-slate-500 w-5">{idx + 1}.</span>
                          <input
                            value={st.name}
                            onChange={(e) => {
                              const next = [...editStops];
                              next[idx] = { ...next[idx], name: e.target.value };
                              setEditStops(next);
                            }}
                            placeholder="Stop name"
                            className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <input
                            value={st.arrivalTime}
                            onChange={(e) => {
                              const next = [...editStops];
                              next[idx] = { ...next[idx], arrivalTime: e.target.value };
                              setEditStops(next);
                            }}
                            placeholder="07:35"
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-mono"
                          />
                          <button type="button" onClick={() => moveStop(idx, -1)} disabled={idx === 0} className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30" title="Move Up">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => moveStop(idx, 1)} disabled={idx === editStops.length - 1} className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30" title="Move Down">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditStops((prev) => prev.filter((_, i) => i !== idx))}
                            disabled={editStops.length <= 1}
                            className="p-1 text-red-600 hover:text-red-800 disabled:opacity-30"
                            title="Remove Stop"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          value={st.landmark}
                          onChange={(e) => {
                            const next = [...editStops];
                            next[idx] = { ...next[idx], landmark: e.target.value };
                            setEditStops(next);
                          }}
                          placeholder="Landmark (optional)"
                          className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-600"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={savingRoute}
                    onClick={() => handleSaveOperationalRoute(rt.route.id)}
                    className="w-full rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {savingRoute ? 'Saving & Notifying...' : 'Save Route Update & Notify Passengers'}
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-sm font-semibold text-slate-900">
                {t(lang, 'passengerList')} · {rt.route.routeCode}
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Passenger</th>
                    <th className="px-4 py-2.5 font-medium">{t(lang, 'type')}</th>
                    <th className="px-4 py-2.5 font-medium">Stop</th>
                    <th className="px-4 py-2.5 font-medium">{t(lang, 'seat')}</th>
                    <th className="px-4 py-2.5 font-medium">{t(lang, 'status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rt.passengers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                        {t(lang, 'noData')}
                      </td>
                    </tr>
                  ) : (
                    rt.passengers.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{p.fullName}</div>
                          <div className="text-xs font-mono text-slate-500 tabular-nums">{p.phone}</div>
                        </td>
                        <td className="px-4 py-2.5">{formatRoleLabel(p.passengerType, lang)}</td>
                        <td className="px-4 py-2.5">{p.stop?.name || '—'}</td>
                        <td className="px-4 py-2.5 text-xs font-mono tabular-nums">
                          {p.seat
                            ? p.seat.seatLocation || `${p.seat.side} Side – Row ${p.seat.rowNumber} – Seat ${p.seat.seatNumber}`
                            : p.allowPassengerSeatChoice && p.status === 'active'
                              ? 'Self-select'
                              : 'Waitlist'}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-medium">{formatStatusLabel(p.status, lang)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <GroupChat
            routeLabel={`${rt.route.routeCode} · ${rt.route.name}`}
            messages={rt.messages}
            lang={lang}
            userRole={user.role}
            currentUserName={user.displayName}
            onSend={(category, message) => handleSendGroupMessage(rt.route.id, category, message)}
          />
        </div>
        );
      })}
    </div>
  );
}
