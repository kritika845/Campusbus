import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type {
  AppUser,
  BusInfo,
  Lang,
  RouteCapacity,
  RouteInfo,
  SeatInfo,
  StopInfo,
} from '../types.ts';
import { setSessionToken } from '../lib/authClient.ts';
import { addYearsISO, getTodayISO } from '../lib/validation.ts';
import { t } from '../i18n/translations.ts';
import { CalendarDateSelect } from './CalendarDateSelect.tsx';
import { SeatMap } from './SeatMap.tsx';

export type PanelKind = 'passenger' | 'driver' | 'admin';

interface AuthPanelProps {
  panel: PanelKind;
  lang: Lang;
  stops: StopInfo[];
  onAuthenticated: (user: AppUser, token: string) => void;
  onCancel?: () => void;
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

type AuthMode = 'login' | 'register' | 'forgot';

const DEMO_ACCOUNTS: Record<PanelKind, { label: string; email: string; password: string }[]> = {
  admin: [
    { label: 'CDGI Transport Admin', email: 'admin@cdgi.edu.in', password: 'Admin@123' },
  ],
  driver: [
    { label: 'Rajesh Sharma (Bus No. 12 · MP09AB1234)', email: 'driver@cdgi.edu.in', password: 'Driver@123' },
  ],
  passenger: [
    { label: 'Demo Student (Kritika Chouhan)', email: 'student@cdgi.edu.in', password: 'Student@123' },
    { label: 'Demo Faculty (Dr. Amit Kulkarni)', email: 'faculty@cdgi.edu.in', password: 'Faculty@123' },
  ],
};

export function AuthPanel({ panel, lang, stops, onAuthenticated, onCancel }: AuthPanelProps) {
  const today = getTodayISO();
  const [mode, setMode] = useState<AuthMode>('login');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Forgot Password fields (local JSON reset preserving existing seat/route)
  const [fpEmail, setFpEmail] = useState('');
  const [fpIdentifier, setFpIdentifier] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');

  // Admin register
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPw, setShowAdminPw] = useState(false);

  // Driver accounts are created only by Admin — no public registration state

  // Passenger register
  const [passengerType, setPassengerType] = useState<'student' | 'faculty'>('student');
  const [paxName, setPaxName] = useState('');
  const [paxId, setPaxId] = useState('');
  const [paxCollegeId, setPaxCollegeId] = useState('');
  const [paxDept, setPaxDept] = useState('CSE');
  const [paxDesig, setPaxDesig] = useState('Assistant Professor');
  const [paxPhone, setPaxPhone] = useState('');
  const [paxEmail, setPaxEmail] = useState('');
  const [paxPassword, setPaxPassword] = useState('');
  const [showPaxPw, setShowPaxPw] = useState(false);
  const [paxAddress, setPaxAddress] = useState('');
  const [paxEmergency, setPaxEmergency] = useState('');
  const [gradDate, setGradDate] = useState(addYearsISO(today, 2));
  const [expDate, setExpDate] = useState(addYearsISO(today, 1));
  const [selectedStopId, setSelectedStopId] = useState('');
  const [resolution, setResolution] = useState<StopResolution | null>(null);
  const [selectedBusId, setSelectedBusId] = useState<number | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<SeatInfo | null>(null);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    setError('');
    setSuccessMsg('');
    setMode('login');
  }, [panel]);

  useEffect(() => {
    if (panel !== 'passenger' || mode !== 'register' || !selectedStopId) {
      setResolution(null);
      setSelectedBusId(null);
      setSelectedSeat(null);
      return;
    }
    let cancelled = false;
    setResolving(true);
    fetch(`/api/stops/${selectedStopId}/resolve`)
      .then(async (r) => {
        if (!r.ok) return null;
        return (await r.json()) as StopResolution;
      })
      .then((data) => {
        if (cancelled || !data) return;
        setResolution(data);
        setSelectedBusId(data.recommendedBus?.id ?? data.buses[0]?.id ?? null);
        setSelectedSeat(null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setResolving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [panel, mode, selectedStopId]);

  const maxFacultyExpiry = addYearsISO(today, 2);
  const selectedBusObj =
    resolution?.buses.find((b) => b.id === selectedBusId) ?? resolution?.recommendedBus ?? null;

  const fillDemo = (email: string, password: string) => {
    setLoginIdentifier(email);
    setLoginPassword(password);
    setError('');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: loginIdentifier.trim(),
          password: loginPassword,
          panel,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Login failed.');
      setSessionToken(json.token);
      onAuthenticated(json.user as AppUser, json.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: fpEmail.trim(),
          identifier: fpIdentifier.trim(),
          newPassword: fpNewPassword,
          panel,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not reset password.');
      setLoginIdentifier(json.email);
      setLoginPassword(fpNewPassword);
      setSuccessMsg(json.message);
      setFpNewPassword('');
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: adminName.trim(),
          email: adminEmail.trim(),
          password: adminPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Admin registration failed.');
      setLoginIdentifier(json.email);
      setLoginPassword(adminPassword);
      setSuccessMsg(json.message);
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  // Driver self-registration removed: only Admin creates driver accounts

  const handleRegisterPassenger = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register-passenger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passengerType,
          fullName: paxName.trim(),
          identifier: paxId.trim(),
          collegeId: paxCollegeId.trim(),
          department: paxDept.trim(),
          designation: passengerType === 'faculty' ? paxDesig.trim() : '',
          phone: paxPhone.trim(),
          email: paxEmail.trim(),
          password: paxPassword,
          address: paxAddress.trim(),
          emergencyContact: paxEmergency.trim(),
          stopId: selectedStopId ? Number(selectedStopId) : null,
          busId: selectedBusObj?.id ?? null,
          seatId: selectedSeat?.id ?? null,
          graduationDate: passengerType === 'student' ? gradDate : '',
          expiryDate: passengerType === 'faculty' ? expDate : '',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Registration failed.');
      setLoginIdentifier(json.email);
      setLoginPassword(paxPassword);
      const seatInfo = json.seatLabel ? ` Assigned seat: ${json.seatLabel}.` : '';
      setSuccessMsg(`${json.message}${seatInfo}`);
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    panel === 'admin'
      ? lang === 'hi'
        ? 'सीडीजीआई एडमिन लॉगिन व पंजीकरण'
        : 'CDGI Admin Panel Access'
      : panel === 'driver'
        ? lang === 'hi'
          ? 'सीडीजीआई ड्राइवर लॉगिन'
          : 'CDGI Driver Panel Login'
        : lang === 'hi'
          ? 'सीडीजीआई छात्र / फैकल्टी लॉगिन'
          : 'CDGI Student / Faculty Access';

  const subtitle =
    lang === 'hi'
      ? 'चमेली देवी ग्रुप ऑफ इंस्टिट्यूशन्स, इंदौर — लोकल JSON स्टोरेज (कोई डेटाबेस या ईमेल सत्यापन नहीं)।'
      : 'Chameli Devi Group of Institutions, Indore — Local JSON storage (no database, no email verification).';

  const demos = DEMO_ACCOUNTS[panel];

  return (
    <div className={`mx-auto ${panel === 'passenger' && mode === 'register' ? 'max-w-4xl' : 'max-w-lg'} space-y-5`}>
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
              <p className="text-xs text-slate-600 mt-0.5 max-w-xl">{subtitle}</p>
            </div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              ← Back
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          {panel === 'driver' ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-xs text-blue-900">
              Driver accounts are created and managed only by the CDGI Transport Admin. Please log in with the credentials assigned to you.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'hi' ? 'लॉगिन' : 'Login'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'hi' ? 'पंजीकरण' : 'Register'}
              </button>
            </div>
          )}

          {successMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-2.5 text-sm text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>{successMsg}</div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 space-y-2">
              <div>{error}</div>
              {error.toLowerCase().includes('already registered') && (
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginIdentifier(paxEmail.trim() || paxId.trim());
                      setError('');
                      setMode('login');
                    }}
                    className="text-blue-700 underline"
                  >
                    Go to Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFpEmail(paxEmail.trim());
                      setFpIdentifier(paxId.trim());
                      setError('');
                      setMode('forgot');
                    }}
                    className="text-amber-800 underline"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Clearly Visible Demo Accounts on Login Page */}
          {mode === 'login' && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 space-y-2.5">
              <div className="text-xs font-semibold text-blue-900">
                Demo Accounts ({panel === 'admin' ? 'Admin' : panel === 'driver' ? 'Driver' : 'Student / Faculty'})
              </div>
              <div className="space-y-2">
                {demos.map((acc) => (
                  <div
                    key={acc.email}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-100 bg-white px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{acc.label}</div>
                      <div className="font-mono text-[11px] text-slate-600">
                        {acc.email} · {acc.password}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => fillDemo(acc.email, acc.password)}
                      className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-800"
                    >
                      Use Demo
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-700">
                  {panel === 'passenger'
                    ? 'Email Address or Enrollment / Employee ID *'
                    : 'Email Address *'}
                </span>
                <input
                  required
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder={demos[0].email}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-700">Password *</span>
                <div className="relative mt-1">
                  <input
                    required
                    type={showLoginPw ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Toggle password visibility"
                    onClick={() => setShowLoginPw((v) => !v)}
                    className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                  >
                    {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setFpEmail(loginIdentifier.includes('@') ? loginIdentifier : '');
                    setFpIdentifier(!loginIdentifier.includes('@') ? loginIdentifier : '');
                    setError('');
                    setSuccessMsg('');
                    setMode('forgot');
                  }}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting
                  ? 'Signing in...'
                  : `Login to ${panel === 'admin' ? 'Admin' : panel === 'driver' ? 'Driver' : 'Passenger'} Dashboard`}
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD FORM (Local JSON reset preserving existing seat/route) */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                Reset your password locally without creating a duplicate account. Your bus, route, seat, and registration stay intact.
              </div>
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-700">Registered Email Address *</span>
                <input
                  required
                  type="email"
                  autoCapitalize="none"
                  value={fpEmail}
                  onChange={(e) => setFpEmail(e.target.value)}
                  placeholder="student@cdgi.edu.in"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              {panel === 'passenger' && (
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-700">Enrollment / Employee ID *</span>
                  <input
                    required
                    type="text"
                    value={fpIdentifier}
                    onChange={(e) => setFpIdentifier(e.target.value)}
                    placeholder="e.g. 0827CS241042"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
              )}
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-700">New Password *</span>
                <input
                  required
                  type="password"
                  minLength={4}
                  value={fpNewPassword}
                  onChange={(e) => setFpNewPassword(e.target.value)}
                  placeholder="Enter new password (min 4 chars)"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting ? 'Updating...' : 'Reset Password'}
                </button>
                <button
                  type="button"
                  onClick={() => { setError(''); setMode('login'); }}
                  className="rounded-md border border-slate-300 px-4 py-2.5 text-sm text-slate-700"
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {/* ADMIN REGISTRATION */}
          {mode === 'register' && panel === 'admin' && (
            <form onSubmit={handleRegisterAdmin} className="space-y-4">
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-700">Full Name *</span>
                <input
                  required
                  type="text"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="CDGI Transport Officer"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-700">Admin Email *</span>
                <input
                  required
                  type="email"
                  autoCapitalize="none"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="officer@cdgi.edu.in"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-700">Password (min 4 chars) *</span>
                <div className="relative mt-1">
                  <input
                    required
                    minLength={4}
                    type={showAdminPw ? 'text' : 'password'}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPw((v) => !v)}
                    className="absolute inset-y-0 right-2.5 flex items-center text-slate-400"
                  >
                    {showAdminPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? 'Registering...' : 'Register Admin Account'}
              </button>
            </form>
          )}

          {/* Driver public registration intentionally removed — Admin creates driver accounts only */}

          {/* PASSENGER (STUDENT / FACULTY) REGISTRATION */}
          {mode === 'register' && panel === 'passenger' && (
            <form onSubmit={handleRegisterPassenger} className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPassengerType('student')}
                  className={`rounded-md border p-3 text-left ${passengerType === 'student' ? 'border-blue-700 bg-blue-50' : 'border-slate-200 bg-white'}`}
                >
                  <div className="text-sm font-semibold">{t(lang, 'student')}</div>
                  <div className="text-[11px] text-slate-600">{t(lang, 'studentExpiryHint')}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPassengerType('faculty')}
                  className={`rounded-md border p-3 text-left ${passengerType === 'faculty' ? 'border-blue-700 bg-blue-50' : 'border-slate-200 bg-white'}`}
                >
                  <div className="text-sm font-semibold">{t(lang, 'faculty')}</div>
                  <div className="text-[11px] text-slate-600">{t(lang, 'facultyExpiryHint')}</div>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-700">{t(lang, 'fullName')} *</span>
                  <input
                    required
                    type="text"
                    value={paxName}
                    onChange={(e) => setPaxName(e.target.value)}
                    placeholder="CDGI Student Name"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-700">
                    {passengerType === 'student' ? `${t(lang, 'enrollmentId')} *` : `${t(lang, 'employeeId')} *`}
                  </span>
                  <input
                    required
                    type="text"
                    value={paxId}
                    onChange={(e) => setPaxId(e.target.value)}
                    placeholder={passengerType === 'student' ? '0827CS241099' : 'EMP-CDGI-105'}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                {passengerType === 'student' ? (
                  <label className="block text-sm">
                    <span className="text-xs font-medium text-slate-700">{t(lang, 'collegeId')}</span>
                    <input
                      type="text"
                      value={paxCollegeId}
                      onChange={(e) => setPaxCollegeId(e.target.value)}
                      placeholder="CDGI-ST-2499"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </label>
                ) : (
                  <label className="block text-sm">
                    <span className="text-xs font-medium text-slate-700">{t(lang, 'designation')}</span>
                    <input
                      type="text"
                      value={paxDesig}
                      onChange={(e) => setPaxDesig(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                )}
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-700">{t(lang, 'department')}</span>
                  <input
                    type="text"
                    value={paxDept}
                    onChange={(e) => setPaxDept(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-700">{t(lang, 'phone')} *</span>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    value={paxPhone}
                    onChange={(e) => setPaxPhone(e.target.value)}
                    placeholder="9826012345"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-xs font-medium text-slate-700">{t(lang, 'registrationDate')} (Auto)</span>
                  <input
                    readOnly
                    type="text"
                    value={today}
                    className="mt-1 w-full rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-mono text-slate-600 cursor-not-allowed"
                  />
                </label>

                <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block text-sm">
                    <span className="text-xs font-medium text-slate-700">{t(lang, 'email')} *</span>
                    <input
                      required
                      type="email"
                      autoCapitalize="none"
                      value={paxEmail}
                      onChange={(e) => setPaxEmail(e.target.value)}
                      placeholder="name@cdgi.edu.in"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="text-xs font-medium text-slate-700">Password (min 4 chars) *</span>
                    <div className="relative mt-1">
                      <input
                        required
                        minLength={4}
                        type={showPaxPw ? 'text' : 'password'}
                        value={paxPassword}
                        onChange={(e) => setPaxPassword(e.target.value)}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPaxPw((v) => !v)}
                        className="absolute inset-y-0 right-2.5 flex items-center text-slate-400"
                      >
                        {showPaxPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>
                </div>

                <div className="md:col-span-2">
                  {passengerType === 'student' ? (
                    <CalendarDateSelect
                      id="student-grad-date"
                      label={t(lang, 'graduationDate')}
                      value={gradDate}
                      onChange={setGradDate}
                      minDate={today}
                      lang={lang}
                    />
                  ) : (
                    <CalendarDateSelect
                      id="faculty-expiry-date"
                      label={`${t(lang, 'expiryDate')} (Max: ${maxFacultyExpiry})`}
                      value={expDate}
                      onChange={setExpDate}
                      minDate={today}
                      maxDate={maxFacultyExpiry}
                      lang={lang}
                    />
                  )}
                </div>

                {passengerType === 'faculty' && (
                  <>
                    <label className="block text-sm">
                      <span className="text-xs font-medium text-slate-700">{t(lang, 'emergencyContact')}</span>
                      <input
                        type="tel"
                        value={paxEmergency}
                        onChange={(e) => setPaxEmergency(e.target.value)}
                        placeholder="9826099999"
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                      />
                    </label>
                    <label className="block text-sm md:col-span-3">
                      <span className="text-xs font-medium text-slate-700">{t(lang, 'address')}</span>
                      <input
                        type="text"
                        value={paxAddress}
                        onChange={(e) => setPaxAddress(e.target.value)}
                        placeholder="Indore, Madhya Pradesh"
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </label>
                  </>
                )}
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="text-sm font-semibold text-slate-900">{t(lang, 'selectStopHeading')}</div>
                <select
                  value={selectedStopId}
                  onChange={(e) => setSelectedStopId(e.target.value)}
                  className="w-full max-w-md rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{t(lang, 'chooseStopPlaceholder')}</option>
                  {stops.map((st) => (
                    <option key={st.id} value={st.id}>
                      {lang === 'hi' && st.nameHi ? `${st.nameHi} (${st.name})` : st.name} — {st.arrivalTime}{st.distanceKm !== undefined ? ` (${st.distanceKm.toFixed(1)} km)` : ''}
                    </option>
                  ))}
                </select>

                {resolving && <p className="text-xs text-slate-500">{t(lang, 'loading')}</p>}

                {resolution && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">{t(lang, 'route')}</span>
                        <span className="font-semibold text-slate-900">
                          {resolution.route.routeCode} · {resolution.route.name}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Bus Display &amp; Plate</span>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                            <Bus className="w-3 h-3" />
                            {selectedBusObj?.busNumber || '—'}
                          </span>
                          {(selectedBusObj?.vehicleNumberPlate || selectedBusObj?.vehicleId) && (
                            <span className="rounded border border-amber-400 bg-amber-300 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-950">
                              {selectedBusObj?.vehicleNumberPlate || selectedBusObj?.vehicleId}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500 block">{t(lang, 'expectedTiming')}</span>
                        <span className="font-mono font-semibold text-slate-900 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {resolution.stop.arrivalTime}
                          {resolution.stop.distanceKm !== undefined ? ` · ${resolution.stop.distanceKm.toFixed(1)} km` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">{t(lang, 'capacity')}</span>
                        <span className="font-mono font-semibold text-slate-900 inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {resolution.capacity?.occupiedSeats ?? 0}/{resolution.capacity?.usableCapacity ?? 0} (
                          {resolution.capacity?.availableSeats ?? 0} free)
                        </span>
                      </div>
                    </div>

                    {resolution.isFull ? (
                      <div className="rounded-md border border-amber-200 bg-amber-50 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>{t(lang, 'busFullNotice')}</span>
                      </div>
                    ) : (
                      <>
                        {resolution.buses.length > 1 && (
                          <div className="flex flex-wrap gap-2">
                            {resolution.buses.map((b) => (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  setSelectedBusId(b.id);
                                  setSelectedSeat(null);
                                }}
                                className={`rounded-md border px-3 py-1 text-xs font-mono ${selectedBusObj?.id === b.id ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600'}`}
                              >
                                {b.busNumber} · {b.vehicleNumberPlate || b.vehicleId} ({b.availableSeats} free)
                              </button>
                            ))}
                          </div>
                        )}
                        <SeatMap
                          seats={selectedBusObj?.seats || resolution.seats}
                          lang={lang}
                          selectedSeatId={selectedSeat?.id ?? null}
                          onSelectSeat={(seat) => setSelectedSeat(seat)}
                        />
                        {selectedSeat && (
                          <div className="text-xs font-mono text-blue-700 font-semibold">
                            Selected: {selectedSeat.seatLocation || `${selectedSeat.side} Side – Row ${selectedSeat.rowNumber} – Seat ${selectedSeat.seatNumber}`} ({selectedSeat.label})
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? 'Registering...' : 'Complete Registration (No Email Verification)'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
