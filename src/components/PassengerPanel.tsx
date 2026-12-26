import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  Bus,
  Check,
  Clock,
  LifeBuoy,
  MapPin,
  Phone,
  RefreshCw,
} from 'lucide-react';
import type {
  AppUser,
  BusInfo,
  GroupMessage,
  Lang,
  NotificationItem,
  RegistrationInfo,
  RouteCapacity,
  RouteInfo,
  SeatInfo,
  StopInfo,
  SupportRequest,
} from '../types.ts';
import { apiFetch } from '../lib/authClient.ts';
import { formatCategoryLabel, formatStatusLabel, t } from '../i18n/translations.ts';
import { SeatMap } from './SeatMap.tsx';
import { GroupChat } from './GroupChat.tsx';
import { CalendarDateSelect } from './CalendarDateSelect.tsx';
import {
  addYearsISO,
  getTodayISO,
  isValidStrictCalendarDate,
  validateEmployeeId,
  validateEnrollment,
  validatePersonName,
  validatePhone10,
} from '../lib/validation.ts';

interface PassengerPanelProps {
  user: AppUser;
  lang: Lang;
  stops: StopInfo[];
  registration: RegistrationInfo | null;
  notifications: NotificationItem[];
  initialGroupMessages: GroupMessage[];
  onRefresh: () => Promise<void>;
}

interface StopResolution {
  stop: StopInfo;
  route: RouteInfo;
  capacity: RouteCapacity | null;
  recommendedBus: BusInfo | null;
  buses: BusInfo[];
  seats: SeatInfo[];
  isFull: boolean;
}

const TODAY = getTodayISO();

export function PassengerPanel({
  user,
  lang,
  stops,
  registration,
  notifications,
  initialGroupMessages,
  onRefresh,
}: PassengerPanelProps) {
  const [subView, setSubView] = useState<'dashboard' | 'alerts' | 'group' | 'support' | 'reregister'>(
    'dashboard',
  );
  const [statusBanner, setStatusBanner] = useState('');

  // Re-registration form state
  const [passengerType, setPassengerType] = useState<'student' | 'faculty'>(
    user.role === 'faculty' ? 'faculty' : 'student',
  );
  const [fullName, setFullName] = useState(user.displayName);
  const [identifier, setIdentifier] = useState(registration?.identifier || '');
  const [collegeId, setCollegeId] = useState(registration?.collegeId || '');
  const [department, setDepartment] = useState(registration?.department || 'CSE');
  const [designation, setDesignation] = useState(registration?.designation || 'Assistant Professor');
  const [phone, setPhone] = useState(registration?.phone || '');
  const regDate = getTodayISO();
  const [gradDate, setGradDate] = useState(addYearsISO(TODAY, 2));
  const [expDate, setExpDate] = useState(addYearsISO(TODAY, 1));
  const [selectedStopId, setSelectedStopId] = useState('');
  const [resolution, setResolution] = useState<StopResolution | null>(null);
  const [selectedBusId, setSelectedBusId] = useState<number | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<SeatInfo | null>(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Option B: Passenger Self Seat Selection
  const [choiceSeats, setChoiceSeats] = useState<SeatInfo[]>([]);
  const [choiceBusLabel, setChoiceBusLabel] = useState('');
  const [choiceSeatId, setChoiceSeatId] = useState<number | null>(null);
  const [choiceLoading, setChoiceLoading] = useState(false);
  const [choiceSaving, setChoiceSaving] = useState(false);
  const [choiceError, setChoiceError] = useState('');

  // Group Chat state
  const [groupMessages, setGroupMessages] = useState<GroupMessage[]>(initialGroupMessages);
  useEffect(() => {
    setGroupMessages(initialGroupMessages);
  }, [initialGroupMessages]);

  // Support Requests state
  const [supportList, setSupportList] = useState<SupportRequest[]>([]);
  const [supCategory, setSupCategory] = useState('damaged_seat');
  const [supSubject, setSupSubject] = useState('');
  const [supDesc, setSupDesc] = useState('');
  const [supStatus, setSupStatus] = useState('');
  const [supSubmitting, setSupSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedStopId) {
      setResolution(null);
      setSelectedBusId(null);
      setSelectedSeat(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/stops/${selectedStopId}/resolve`)
      .then((r) => r.json())
      .then((data: StopResolution) => {
        if (cancelled) return;
        setResolution(data);
        setSelectedBusId(data.recommendedBus?.id ?? data.buses[0]?.id ?? null);
        setSelectedSeat(null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedStopId]);

  const loadGroupMessages = async (routeId: number) => {
    const res = await apiFetch(`/api/groups/${routeId}/messages`);
    if (res.ok) {
      const json = await res.json();
      setGroupMessages(json.messages || []);
    }
  };

  const loadSupport = async () => {
    const res = await apiFetch('/api/support/my');
    if (res.ok) {
      const json = await res.json();
      setSupportList(json.requests || []);
    }
  };

  useEffect(() => {
    if (subView === 'group' && registration?.routeId) {
      loadGroupMessages(registration.routeId);
    }
    if (subView === 'support') {
      loadSupport();
    }
  }, [subView, registration?.routeId]);

  useEffect(() => {
    if (
      registration?.allowPassengerSeatChoice &&
      registration.status === 'active' &&
      !registration.seatId &&
      registration.busId
    ) {
      setChoiceLoading(true);
      setChoiceError('');
      apiFetch('/api/me/assignable-bus-seats')
        .then(async (r) => {
          const json = await r.json();
          if (!r.ok) throw new Error(json.error || 'Could not load bus seats.');
          setChoiceSeats(json.seats || []);
          setChoiceBusLabel(
            json.bus
              ? `${json.bus.busNumber} · ${json.bus.vehicleNumberPlate || json.bus.vehicleId}`
              : registration.bus
                ? `${registration.bus.busNumber} · ${registration.bus.vehicleNumberPlate || registration.bus.vehicleId}`
                : '',
          );
        })
        .catch((err) => {
          setChoiceError(err instanceof Error ? err.message : 'Could not load seats.');
        })
        .finally(() => setChoiceLoading(false));
    } else {
      setChoiceSeats([]);
      setChoiceSeatId(null);
    }
  }, [registration?.id, registration?.allowPassengerSeatChoice, registration?.status, registration?.seatId, registration?.busId]);

  const handleConfirmSelfSeat = async () => {
    if (!choiceSeatId) {
      setChoiceError('Please click an available seat in the layout first.');
      return;
    }
    setChoiceSaving(true);
    setChoiceError('');
    try {
      const res = await apiFetch('/api/me/select-seat', {
        method: 'POST',
        body: JSON.stringify({ seatId: choiceSeatId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not assign selected seat.');
      setStatusBanner('Your physical seat has been confirmed and saved.');
      setChoiceSeatId(null);
      await onRefresh();
    } catch (err) {
      setChoiceError(err instanceof Error ? err.message : 'Seat selection failed.');
    } finally {
      setChoiceSaving(false);
    }
  };

  const maxFacultyExpiry = addYearsISO(regDate, 2);
  const facultyExpiryInvalid =
    passengerType === 'faculty' &&
    (!isValidStrictCalendarDate(expDate) || expDate <= regDate || expDate > maxFacultyExpiry);
  const studentGradInvalid =
    passengerType === 'student' && (!isValidStrictCalendarDate(gradDate) || gradDate <= regDate);
  const selectedBusObj =
    resolution?.buses.find((b) => b.id === selectedBusId) ?? resolution?.recommendedBus ?? null;

  const handleMarkRead = async (id: number) => {
    const res = await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    if (res.ok) await onRefresh();
  };

  const handleCancelReservation = async () => {
    if (!registration) return;
    setStatusBanner('');
    const res = await apiFetch(`/api/registrations/${registration.id}/cancel`, { method: 'POST' });
    if (res.ok) {
      setStatusBanner('Your reservation has been cancelled and your seat released.');
      await onRefresh();
    }
  };

  const handleReRegister = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const nameErr = validatePersonName(fullName, 'Full name');
    if (nameErr) { setFormError(nameErr); return; }
    const idErr =
      passengerType === 'student'
        ? validateEnrollment(identifier)
        : validateEmployeeId(identifier, 'Employee ID');
    if (idErr) { setFormError(idErr); return; }
    if (passengerType === 'student') {
      const colErr = validateEmployeeId(collegeId, 'College ID');
      if (colErr) { setFormError(colErr); return; }
    }
    const phoneErr = validatePhone10(phone, 'Contact number');
    if (phoneErr) { setFormError(phoneErr); return; }
    if (passengerType === 'student' && studentGradInvalid) {
      setFormError('Please select a valid future graduation date (Month 1–12).');
      return;
    }
    if (passengerType === 'faculty' && facultyExpiryInvalid) {
      setFormError('Faculty expiry date must be valid and within 2 years of registration.');
      return;
    }
    if (!selectedStopId) {
      setFormError('Please select a boarding stop.');
      return;
    }
    if (resolution && !resolution.isFull && !selectedSeat) {
      setFormError('Please select an available physical seat.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({
          passengerType,
          fullName: fullName.trim(),
          identifier: identifier.trim(),
          collegeId: passengerType === 'student' ? collegeId.trim() : '',
          department: department.trim(),
          designation: passengerType === 'faculty' ? designation.trim() : '',
          phone: phone.trim(),
          stopId: Number(selectedStopId),
          busId: selectedBusObj?.id,
          seatId: resolution?.isFull ? null : selectedSeat?.id ?? null,
          registrationDate: regDate,
          graduationDate: passengerType === 'student' ? gradDate : '',
          expiryDate: passengerType === 'faculty' ? expDate : '',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not re-register.');
      setStatusBanner('Registration updated successfully.');
      await onRefresh();
      setSubView('dashboard');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to re-register.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendGroupMessage = async (category: string, message: string) => {
    if (!registration?.routeId) return;
    const res = await apiFetch(`/api/groups/${registration.routeId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ category, message, busId: registration.busId }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to send message.');
    await loadGroupMessages(registration.routeId);
  };

  const handleSupportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSupSubmitting(true);
    setSupStatus('');
    try {
      const res = await apiFetch('/api/support', {
        method: 'POST',
        body: JSON.stringify({
          registrationId: registration?.id ?? null,
          busId: registration?.busId ?? null,
          seatId: registration?.seatId ?? null,
          routeId: registration?.routeId ?? null,
          category: supCategory,
          subject: supSubject,
          description: supDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to submit.');
      setSupSubject('');
      setSupDesc('');
      setSupStatus('Support request sent to Admin.');
      await loadSupport();
    } catch (err) {
      setSupStatus(err instanceof Error ? err.message : 'Failed to submit.');
    } finally {
      setSupSubmitting(false);
    }
  };

  const unreadAlerts = notifications.filter((n) => !n.isRead);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t(lang, 'myDashboard')}
          </h2>
          <p className="text-sm text-slate-600">
            {lang === 'hi'
              ? 'आपकी सीट, बस, एडमिन अलर्ट, व्हाट्सएप जैसा ग्रुप और सहायता अनुरोध।'
              : 'Live view of your bus, seat, Admin updates, alerts, route group chat, and support tickets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRefresh()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { id: 'dashboard', label: t(lang, 'myDashboard') },
              { id: 'alerts', label: `Alerts${unreadAlerts.length ? ` (${unreadAlerts.length})` : ''}` },
              { id: 'group', label: t(lang, 'busGroup') },
              { id: 'support', label: t(lang, 'support') },
              ...(!registration || registration.status === 'expired' || registration.status === 'cancelled'
                ? [{ id: 'reregister', label: t(lang, 'reRegister') }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id as typeof subView)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  subView === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {statusBanner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {statusBanner}
        </div>
      )}

      {/* Unread Admin / Waiting-List / Expiry Alerts Banner */}
      {unreadAlerts.length > 0 && subView === 'dashboard' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
              <Bell className="w-4 h-4 text-amber-700" />
              {unreadAlerts.length} New Update{unreadAlerts.length > 1 ? 's' : ''} / Alert
              {unreadAlerts.length > 1 ? 's' : ''} from Admin
            </div>
            <button
              type="button"
              onClick={() => setSubView('alerts')}
              className="text-xs font-semibold text-amber-900 hover:underline"
            >
              View All Alerts →
            </button>
          </div>
          <p className="text-sm text-amber-800">
            <strong>{unreadAlerts[0].title}:</strong> {unreadAlerts[0].message}
          </p>
        </div>
      )}

      {/* DASHBOARD VIEW */}
      {subView === 'dashboard' && (
        <>
          {!registration ? (
            <div className="rounded-lg border border-slate-200 bg-white p-10 text-center space-y-3">
              <Bus className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-lg font-semibold text-slate-900">No active bus assignment yet</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Your assignment may have been removed or expired. Register again to select a stop and seat.
              </p>
              <button
                type="button"
                onClick={() => setSubView('reregister')}
                className="rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
              >
                {t(lang, 'reRegister')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-6">
                {registration.allowPassengerSeatChoice &&
                  registration.status === 'active' &&
                  !registration.seatId &&
                  registration.busId && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">
                            Choose Your Seat {choiceBusLabel ? `· ${choiceBusLabel}` : ''}
                          </h3>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Admin assigned this bus to you and enabled self-selection. Pick any available seat below and confirm.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!choiceSeatId || choiceSaving}
                          onClick={handleConfirmSelfSeat}
                          className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          {choiceSaving ? 'Confirming...' : 'Confirm My Seat'}
                        </button>
                      </div>
                      {choiceError && (
                        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                          {choiceError}
                        </div>
                      )}
                      {choiceLoading ? (
                        <div className="text-xs text-slate-500">Loading available seats...</div>
                      ) : (
                        <SeatMap
                          seats={choiceSeats}
                          lang={lang}
                          selectedSeatId={choiceSeatId}
                          onSelectSeat={(seat) => {
                            if (seat.status === 'available') {
                              setChoiceSeatId(seat.id);
                              setChoiceError('');
                            }
                          }}
                        />
                      )}
                    </div>
                  )}

                {registration.status === 'expired' && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-sm text-red-900">
                      <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold">{t(lang, 'expiredTitle')}</div>
                        <div>{registration.expiryNotice}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubView('reregister')}
                      className="rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800"
                    >
                      {t(lang, 'reRegister')}
                    </button>
                  </div>
                )}

                <div className="rounded-lg border border-slate-200 bg-white overflow-hidden grid grid-cols-1 md:grid-cols-5">
                  <div className="md:col-span-2 bg-slate-100 min-h-[200px]">
                    {registration.bus?.photoUrl ? (
                      <img
                        src={registration.bus.photoUrl}
                        alt={registration.bus.busNumber}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover min-h-[200px]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Bus className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  <div className="md:col-span-3 p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{registration.passengerType === 'student' ? t(lang, 'student') : t(lang, 'faculty')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{registration.identifier}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            registration.status === 'active'
                              ? 'text-emerald-700'
                              : registration.status === 'extra_waitlist'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {formatStatusLabel(registration.status, lang)}
                        </span>
                      </div>
                      <h3 className="mt-1 text-xl font-semibold text-slate-900">{registration.fullName}</h3>
                      <p className="text-sm text-slate-600">
                        {registration.route?.routeCode} · {registration.route?.name || 'Route pending'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
                      <div>
                        <div className="text-xs text-slate-500">Bus Display &amp; Plate</div>
                        {registration.bus ? (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                              {registration.bus.busNumber}
                            </span>
                            <span className="rounded border border-amber-400 bg-amber-300 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-950 tabular-nums">
                              {registration.bus.vehicleNumberPlate || registration.bus.vehicleId}
                            </span>
                          </div>
                        ) : (
                          <div className="font-mono text-sm font-semibold text-slate-900">—</div>
                        )}
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">{t(lang, 'seatLocation')}</div>
                        <div className="font-mono text-xs font-semibold text-blue-700 tabular-nums mt-1">
                          {registration.seat
                            ? registration.seat.seatLocation || `${registration.seat.side} Side – Row ${registration.seat.rowNumber} – Seat ${registration.seat.seatNumber}`
                            : registration.allowPassengerSeatChoice && registration.status === 'active'
                              ? 'Choose Your Seat'
                              : registration.status === 'extra_waitlist'
                                ? 'Waiting List'
                                : 'No Seat'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">{t(lang, 'expectedTiming')}</div>
                        <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums inline-flex items-center gap-1 mt-0.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {registration.stop?.arrivalTime || '—'}
                        </div>
                        {registration.bus?.campusStatus && (
                          <div className="mt-1">
                            <span
                              className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${
                                registration.bus.campusStatus === 'Entered Campus'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : registration.bus.campusStatus === 'Left Campus'
                                    ? 'bg-slate-200 text-slate-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {registration.bus.campusStatus}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Details Card */}
                <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                  <div className="px-6 py-3 bg-slate-50 text-sm font-semibold text-slate-900">
                    Registration &amp; Assignment Details
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 p-6 text-sm">
                    <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                      <span className="text-slate-500">{t(lang, 'phone')}</span>
                      <span className="font-mono tabular-nums">{registration.phone}</span>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                      <span className="text-slate-500">{t(lang, 'email')}</span>
                      <span className="truncate">{registration.email}</span>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                      <span className="text-slate-500">{t(lang, 'reservationDate')}</span>
                      <span className="font-mono tabular-nums">{registration.registrationDate}</span>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                      <span className="text-slate-500">
                        {registration.passengerType === 'student' ? t(lang, 'graduationDate') : t(lang, 'validUntil')}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">{registration.expiryDate}</span>
                    </div>
                    <div className="flex justify-between gap-2 sm:col-span-2">
                      <span className="text-slate-500 inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        Boarding Stop
                      </span>
                      <span className="font-medium text-slate-900">
                        {registration.stop?.name || '—'} {registration.stop?.landmark ? `· ${registration.stop.landmark}` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Consistent Route Stop-Wise Timings */}
                {registration.routeId && (() => {
                  const routeStops = stops
                    .filter((s) => s.routeId === registration.routeId)
                    .sort((a, b) => a.sequenceOrder - b.sequenceOrder);
                  if (routeStops.length === 0) return null;
                  const depTime = registration.route?.departureTime || routeStops[0]?.arrivalTime || '—';
                  const arrTime = registration.route?.arrivalTime || routeStops[routeStops.length - 1]?.arrivalTime || '—';
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                      <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-900">
                          Live Route &amp; Stop-Wise Timings · {registration.route?.routeCode}
                          {registration.bus?.busNumber
                            ? ` (${registration.bus.busNumber} · ${registration.bus.vehicleNumberPlate || registration.bus.vehicleId})`
                            : ''}
                        </div>
                        <span className="font-mono text-xs text-slate-600">
                          Dep {depTime} → Arr {arrTime}
                          {registration.route?.totalDistanceKm ? ` · ${registration.route.totalDistanceKm.toFixed(1)} km` : ''}
                        </span>
                      </div>
                      {registration.route?.operationalNote && (
                        <div className="px-6 py-2.5 bg-amber-50 border-b border-amber-100 text-xs text-amber-900">
                          <strong>Operational Update:</strong> {registration.route.operationalNote}
                          {registration.route.lastUpdatedBy ? ` (by ${registration.route.lastUpdatedBy})` : ''}
                        </div>
                      )}
                      <ol className="divide-y divide-slate-100">
                        {routeStops.map((st) => {
                          const isMine = st.id === registration.stopId;
                          return (
                            <li
                              key={st.id}
                              className={`px-6 py-2.5 flex items-center justify-between gap-3 text-sm ${
                                isMine ? 'bg-blue-50/70' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-xs text-slate-400 w-5">{st.sequenceOrder}.</span>
                                <div className="truncate">
                                  <span className={`font-medium ${isMine ? 'text-blue-900' : 'text-slate-900'}`}>
                                    {lang === 'hi' && st.nameHi ? st.nameHi : st.name}
                                  </span>
                                  {isMine && (
                                    <span className="ml-2 text-[11px] font-semibold text-blue-700">
                                      (Your Stop)
                                    </span>
                                  )}
                                  {st.landmark && (
                                    <span className="block text-[11px] text-slate-500">
                                      {st.landmark}
                                      {st.distanceKm !== undefined ? ` · ${st.distanceKm.toFixed(1)} km` : ''}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                                {st.arrivalTime}
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  );
                })()}
              </div>

              {/* Driver Card + Quick Actions */}
              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                  <div className="text-xs font-semibold text-slate-500">{t(lang, 'driver')}</div>
                  <div className="flex items-center gap-3">
                    {registration.driver?.photoUrl ? (
                      <img
                        src={registration.driver.photoUrl}
                        alt={registration.driver.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center font-semibold text-slate-500">
                        D
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {registration.driver?.name || 'Not assigned yet'}
                      </div>
                      <div className="text-xs font-mono text-slate-600 tabular-nums inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {registration.driver?.phone || '—'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSubView('group')}
                      className="w-full rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
                    >
                      Open Route Group ({groupMessages.filter((m) => !m.isDeleted).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubView('alerts')}
                      className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Admin Alerts ({unreadAlerts.length} new)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubView('support')}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <LifeBuoy className="w-4 h-4" />
                      {t(lang, 'support')}
                    </button>
                    {['active', 'extra_waitlist'].includes(registration.status) && (
                      <button
                        type="button"
                        onClick={handleCancelReservation}
                        className="w-full rounded-md border border-red-200 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        {t(lang, 'cancelReservation')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ALERTS & ADMIN UPDATES */}
      {subView === 'alerts' && (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Alerts &amp; Admin Updates</h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{notifications.length} total</span>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No alerts yet.</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-5 py-4 flex flex-wrap items-start justify-between gap-3 ${
                    n.isRead ? 'bg-white' : 'bg-blue-50/50'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                    <p className="text-sm text-slate-700 mt-0.5">{n.message}</p>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-1">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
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
      )}

      {/* GROUP CHAT */}
      {subView === 'group' && (
        <>
          {!registration?.routeId ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              Register for a route to join its bus group chat.
            </div>
          ) : (
            <GroupChat
              routeLabel={`${registration.route?.routeCode ?? ''} · ${registration.route?.name ?? ''}`}
              messages={groupMessages}
              lang={lang}
              userRole={user.role}
              currentUserName={user.displayName}
              onSend={handleSendGroupMessage}
            />
          )}
        </>
      )}

      {/* SUPPORT */}
      {subView === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSupportSubmit} className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">{t(lang, 'submitSupport')}</h3>
            {supStatus && (
              <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                {supStatus}
              </div>
            )}
            <label className="block text-sm">
              <span className="text-xs font-medium text-slate-700">Issue Category</span>
              <select value={supCategory} onChange={(e) => setSupCategory(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                {['damaged_seat', 'seat_change', 'bus_problem', 'route_problem', 'registration_problem', 'reservation_problem', 'other'].map((c) => (
                  <option key={c} value={c}>{formatCategoryLabel(c, lang)}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-xs font-medium text-slate-700">Subject *</span>
              <input required value={supSubject} onChange={(e) => setSupSubject(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block text-sm">
              <span className="text-xs font-medium text-slate-700">Description *</span>
              <textarea required rows={4} value={supDesc} onChange={(e) => setSupDesc(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <button type="submit" disabled={supSubmitting} className="w-full rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50">
              {t(lang, 'submitSupport')}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-sm font-semibold text-slate-900">
              My Support Requests
            </div>
            <div className="divide-y divide-slate-100">
              {supportList.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">{t(lang, 'noData')}</div>
              ) : (
                supportList.map((sr) => (
                  <div key={sr.id} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{formatCategoryLabel(sr.category, lang)}</span>
                      <span className={`font-semibold ${sr.status === 'resolved' ? 'text-emerald-700' : sr.status === 'in_progress' ? 'text-amber-700' : 'text-blue-700'}`}>
                        {formatStatusLabel(sr.status, lang)}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{sr.subject}</div>
                    <p className="text-sm text-slate-600">{sr.description}</p>
                    {sr.adminResponse && (
                      <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">Admin: </span>
                        {sr.adminResponse}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* RE-REGISTRATION */}
      {subView === 'reregister' && (
        <form onSubmit={handleReRegister} className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="text-lg font-semibold text-slate-900">{t(lang, 'reRegister')}</h3>
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{formError}</div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="text-xs">
              <span className="font-medium text-slate-700">Passenger Type</span>
              <select value={passengerType} onChange={(e) => setPassengerType(e.target.value as 'student' | 'faculty')} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="student">{t(lang, 'student')}</option>
                <option value="faculty">{t(lang, 'faculty')}</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="font-medium text-slate-700">Full Name *</span>
              <input required placeholder="Letters and spaces only" value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="text-xs">
              <span className="font-medium text-slate-700">{passengerType === 'student' ? 'Enrollment Number *' : 'Employee ID *'}</span>
              <input required placeholder={passengerType === 'student' ? 'e.g. 0827CS231045' : 'e.g. FAC-104'} value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
            </label>
            {passengerType === 'student' ? (
              <label className="text-xs">
                <span className="font-medium text-slate-700">College ID *</span>
                <input required placeholder="College ID" value={collegeId} onChange={(e) => setCollegeId(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
              </label>
            ) : (
              <label className="text-xs">
                <span className="font-medium text-slate-700">Designation *</span>
                <input required placeholder="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </label>
            )}
            <label className="text-xs">
              <span className="font-medium text-slate-700">Department</span>
              <input placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="text-xs">
              <span className="font-medium text-slate-700">Contact Number (10 digits) *</span>
              <input required inputMode="numeric" maxLength={10} placeholder="9876543210" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
            </label>
            <label className="text-xs">
              <span className="font-medium text-slate-700">Registration Date (auto-set today)</span>
              <input readOnly value={regDate} className="mt-1 w-full rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-mono text-slate-600 cursor-not-allowed" />
            </label>
            <div className="md:col-span-2">
              {passengerType === 'student' ? (
                <CalendarDateSelect
                  label={lang === 'hi' ? 'स्नातक तिथि (Graduation Date) *' : 'Graduation Date *'}
                  value={gradDate}
                  onChange={setGradDate}
                  minDate={regDate}
                  lang={lang}
                  required
                />
              ) : (
                <CalendarDateSelect
                  label={lang === 'hi' ? 'सीट समाप्ति तिथि (अधिकतम 2 वर्ष) *' : 'Seat Expiry Date (max 2 years) *'}
                  value={expDate}
                  onChange={setExpDate}
                  minDate={regDate}
                  maxDate={maxFacultyExpiry}
                  lang={lang}
                  required
                />
              )}
            </div>
            <label className="text-xs md:col-span-3">
              <span className="font-medium text-slate-700">Boarding Stop *</span>
              <select required value={selectedStopId} onChange={(e) => setSelectedStopId(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">{t(lang, 'chooseStopPlaceholder')}</option>
                {stops.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} — {st.arrivalTime}{st.distanceKm !== undefined ? ` (${st.distanceKm.toFixed(1)} km)` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {resolution && !resolution.isFull && (
            <SeatMap
              seats={selectedBusObj?.seats || resolution.seats}
              lang={lang}
              selectedSeatId={selectedSeat?.id ?? null}
              onSelectSeat={(seat) => setSelectedSeat(seat)}
            />
          )}

          <button type="submit" disabled={submitting || facultyExpiryInvalid || studentGradInvalid} className="rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50">
            {submitting ? 'Saving...' : resolution?.isFull ? t(lang, 'joinWaitlist') : t(lang, 'confirmReservation')}
          </button>
        </form>
      )}
    </div>
  );
}
