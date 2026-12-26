import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Bus, Clock, MapPin, ShieldCheck, UserCheck, Users } from 'lucide-react';
import type {
  AppUser,
  GroupMessage,
  Lang,
  NotificationItem,
  RegistrationInfo,
  RouteInfo,
  StopInfo,
} from './types.ts';
import { apiFetch, getSessionToken, setSessionToken } from './lib/authClient.ts';
import { t } from './i18n/translations.ts';
import { AuthPanel, type PanelKind } from './components/AuthPanel.tsx';
import { PassengerPanel } from './components/PassengerPanel.tsx';
import { DriverPanel } from './components/DriverPanel.tsx';
import { AdminPanel } from './components/AdminPanel.tsx';

const HERO_IMAGE = '/src/assets/images/cdgi_yellow_bus_hero_1798289357599.jpg';
const STUDENTS_IMAGE = '/src/assets/images/cdgi_students_boarding_bus12_1798292103657.jpg';

interface PublicOverview {
  stats: {
    routes: number;
    stops: number;
    buses: number;
    drivers: number;
    totalSeats: number;
    occupiedSeats: number;
    availableSeats: number;
    damagedSeats: number;
  };
  routes: RouteInfo[];
  stops: StopInfo[];
}

function roleMatchesPanel(role: AppUser['role'], panel: PanelKind): boolean {
  if (panel === 'admin') return role === 'admin';
  if (panel === 'driver') return role === 'driver';
  return role === 'student' || role === 'faculty';
}

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [myReg, setMyReg] = useState<RegistrationInfo | null>(null);
  const [sessionReg, setSessionReg] = useState<RegistrationInfo | null>(null);
  const [myNotifs, setMyNotifs] = useState<NotificationItem[]>([]);
  const [myGroupMsgs, setMyGroupMsgs] = useState<GroupMessage[]>([]);
  const [selectedPanel, setSelectedPanel] = useState<'none' | PanelKind>('none');
  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [authError, setAuthError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const loadPublicOverview = async () => {
    try {
      const res = await fetch('/api/public/overview');
      if (res.ok) {
        const data = (await res.json()) as PublicOverview;
        setOverview(data);
      }
    } catch (err) {
      console.error('Failed to fetch public overview:', err);
    }
  };

  const loadMe = async () => {
    const token = getSessionToken();
    if (!token) return;
    try {
      const res = await apiFetch('/api/me');
      if (!res.ok) return;
      const data = await res.json();
      setAppUser(data.user);
      setMyReg(data.registration ?? null);
      setMyNotifs(data.notifications ?? []);
      setMyGroupMsgs(data.groupMessages ?? []);
      if (data.user.preferredLang === 'hi' || data.user.preferredLang === 'en') {
        setLang(data.user.preferredLang);
      }
    } catch {
      // Ignore transient fetch issues
    }
  };

  useEffect(() => {
    loadPublicOverview();
  }, []);

  const openPanel = (panel: PanelKind) => {
    setAuthError('');
    setSelectedPanel(panel);
    setTimeout(() => {
      const el = document.getElementById('workspace');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 30);
  };

  const handleAuthenticated = async (user: AppUser, token: string) => {
    setSessionToken(token);
    setAuthError('');
    setAppUser(user);
    if (user.preferredLang === 'hi' || user.preferredLang === 'en') {
      setLang(user.preferredLang);
    }
    if (user.role === 'admin') {
      setSelectedPanel('admin');
    } else if (user.role === 'driver') {
      setSelectedPanel('driver');
    } else {
      setSelectedPanel('passenger');
      await loadMe();
    }
    await loadPublicOverview();
  };

  const handleLangChange = async (next: Lang) => {
    setLang(next);
    if (appUser && getSessionToken()) {
      await apiFetch('/api/me/language', {
        method: 'PATCH',
        body: JSON.stringify({ lang: next }),
      }).catch(() => {});
    }
  };

  const handleSignOut = async () => {
    if (getSessionToken()) {
      await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    setSessionToken(null);
    setAppUser(null);
    setMyReg(null);
    setSessionReg(null);
    setMyNotifs([]);
    setMyGroupMsgs([]);
    setSelectedPanel('none');
    setAuthError('');
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const refreshAll = async () => {
    await Promise.all([
      loadPublicOverview(),
      appUser && getSessionToken() ? loadMe() : Promise.resolve(),
    ]);
  };

  const isPanelAuthorized =
    selectedPanel !== 'none' && appUser !== null && roleMatchesPanel(appUser.role, selectedPanel);

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-[1440px] px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setSelectedPanel('none');
              scrollToSection('top');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t(lang, 'brand')}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('routes')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t(lang, 'navRoutes')}
            </button>
            <button
              type="button"
              onClick={() => openPanel('passenger')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                selectedPanel === 'passenger' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              {t(lang, 'panelStudentFaculty')}
            </button>
            <button
              type="button"
              onClick={() => openPanel('driver')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                selectedPanel === 'driver' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              {t(lang, 'panelDriver')}
            </button>
            <button
              type="button"
              onClick={() => openPanel('admin')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                selectedPanel === 'admin' ? 'text-blue-700 font-semibold' : ''
              }`}
            >
              {t(lang, 'panelAdmin')}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {appUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                {t(lang, 'signOut')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openPanel('passenger')}
                className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                {t(lang, 'signIn')}
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 mx-auto w-full max-w-[1440px] px-6 py-8 space-y-12">
        {authError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {authError}
          </div>
        )}

        {/* Active Panel Workspace (Strict Auth Gate per Panel) */}
        <section id="workspace" className="space-y-6">
          {selectedPanel !== 'none' ? (
            <>
              {/* Signed-in Session Bar / Panel Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-5 py-3.5">
                <div className="text-sm text-slate-600">
                  {appUser ? (
                    <>
                      <span className="font-semibold text-slate-900">{appUser.displayName}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-xs text-slate-500">{appUser.email}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-xs font-medium text-blue-700 capitalize">{appUser.role}</span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-600">
                      Sign in or register for the selected panel below to continue.
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    {(['passenger', 'driver', 'admin'] as PanelKind[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => openPanel(p)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          selectedPanel === p
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {p === 'passenger'
                          ? t(lang, 'panelStudentFaculty')
                          : p === 'driver'
                            ? t(lang, 'panelDriver')
                            : t(lang, 'panelAdmin')}
                      </button>
                    ))}
                  </div>

                  {/* English / Hindi Switcher */}
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => handleLangChange('en')}
                      className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                        lang === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLangChange('hi')}
                      className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                        lang === 'hi' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      हिंदी
                    </button>
                  </div>
                </div>
              </div>

              {isPanelAuthorized && appUser ? (
                <>
                  {selectedPanel === 'passenger' && (
                    <PassengerPanel
                      user={appUser}
                      lang={lang}
                      stops={overview?.stops ?? []}
                      registration={myReg ?? sessionReg}
                      notifications={myNotifs}
                      initialGroupMessages={myGroupMsgs}
                      onRefresh={refreshAll}
                    />
                  )}

                  {selectedPanel === 'driver' && <DriverPanel user={appUser} lang={lang} />}

                  {selectedPanel === 'admin' && (
                    <AdminPanel lang={lang} currentUserName={appUser.displayName} />
                  )}
                </>
              ) : (
                <AuthPanel
                  panel={selectedPanel}
                  lang={lang}
                  stops={overview?.stops ?? []}
                  onAuthenticated={handleAuthenticated}
                  onCancel={() => setSelectedPanel('none')}
                />
              )}
            </>
          ) : (
            /* Public Landing Hero with 3 Explicit Panel Entry Cards */
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8 lg:p-12">
                  <div className="space-y-6">
                    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                      <button
                        type="button"
                        onClick={() => handleLangChange('en')}
                        className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                          lang === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLangChange('hi')}
                        className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                          lang === 'hi' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        हिंदी
                      </button>
                    </div>

                    <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                      {t(lang, 'heroTitle')}
                    </h1>

                    <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                      {t(lang, 'heroSubtitle')}
                    </p>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openPanel('passenger')}
                      className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-6 py-3 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      {t(lang, 'panelStudentFaculty')}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('routes')}
                      className="rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      {t(lang, 'heroBrowse')}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden min-h-[300px]">
                  {heroImgFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-8">
                      <Bus className="w-16 h-16 mb-3" />
                      <span className="text-sm font-medium">{t(lang, 'brand')}</span>
                    </div>
                  ) : (
                    <img
                      src={HERO_IMAGE}
                      alt="Yellow CDGI Indore college buses and students in white shirts and grey trousers at Chameli Devi Group of Institutions campus"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover min-h-[300px]"
                    />
                  )}
                </div>
              </div>

              {/* 3 Dedicated Role Panel Entry Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => openPanel('passenger')}
                  className="rounded-lg border border-slate-200 bg-white p-6 text-left hover:border-blue-600 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <Users className="w-5 h-5 text-blue-700" />
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-base font-semibold text-slate-900">
                    {t(lang, 'panelStudentFaculty')}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Register with your stop and physical seat, then sign in to view your pass, alerts, support tickets, and route group messages.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => openPanel('driver')}
                  className="rounded-lg border border-slate-200 bg-white p-6 text-left hover:border-blue-600 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <UserCheck className="w-5 h-5 text-emerald-700" />
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-base font-semibold text-slate-900">
                    {t(lang, 'panelDriver')}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Admin creates Driver accounts. Sign in with your assigned credentials to view your bus, stops, timings, passengers, and campus status.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => openPanel('admin')}
                  className="rounded-lg border border-slate-200 bg-white p-6 text-left hover:border-blue-600 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <ShieldCheck className="w-5 h-5 text-slate-900" />
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-base font-semibold text-slate-900">
                    {t(lang, 'panelAdmin')}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Admin sign-up and login required. Manage buses, seats, waiting list, alerts, group announcements, support, and restore deleted records.
                  </p>
                </button>
              </div>

              {/* Full-width 4-column live KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: t(lang, 'routesLabel'), value: overview?.stats.routes ?? '—' },
                  { label: t(lang, 'stopsLabel'), value: overview?.stats.stops ?? '—' },
                  { label: t(lang, 'busesLabel'), value: overview?.stats.buses ?? '—' },
                  { label: t(lang, 'seatsAvailableLabel'), value: overview?.stats.availableSeats ?? '—' },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-lg border border-slate-200 bg-white p-5">
                    <div className="text-xs text-slate-500">{kpi.label}</div>
                    <div className="mt-1 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* CDGI Uniform Student Transportation Showcase */}
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
                <div className="md:col-span-5 bg-slate-100 min-h-[220px]">
                  <img
                    src={STUDENTS_IMAGE}
                    alt="CDGI Indore students in white shirt and grey trousers boarding a yellow college bus"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover min-h-[220px]"
                  />
                </div>
                <div className="md:col-span-7 p-6 md:p-8 flex flex-col justify-center space-y-3">
                  <div className="text-xs font-semibold text-blue-700">
                    {lang === 'hi' ? 'चमेली देवी ग्रुप ऑफ इंस्टिट्यूशन्स, इंदौर' : 'Chameli Devi Group of Institutions (CDGI), Indore'}
                  </div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {lang === 'hi'
                      ? 'सुरक्षित एवं समयबद्ध पीली कॉलेज बस सेवा'
                      : 'Safe, Scheduled Yellow College Bus Fleet'}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'hi'
                      ? 'सीडीजीआई छात्र, फैकल्टी और स्टाफ के लिए डेमो रूट, स्टॉप-वार समय, ड्राइवर अपडेट और फिजिकल सीट बुकिंग — पूरी तरह लोकल JSON स्टोरेज पर संचालित।'
                      : 'Dedicated campus transportation for CDGI Students, Faculty, and Staff across Indore with stop-wise timings, live driver operational updates, and physical seat reservation — running 100% database-free on local JSON storage.'}
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => openPanel('passenger')}
                      className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
                    >
                      {lang === 'hi' ? 'छात्र / फैकल्टी पोर्टल खोलें' : 'Open Student / Faculty Portal'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Live Routes & Timings Section */}
        <section id="routes" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {lang === 'hi'
                  ? 'सीडीजीआई इंदौर रूट एवं स्टॉप समय (डेमो डेटा)'
                  : 'CDGI Indore Bus Routes & Timings (Demo Data)'}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                {lang === 'hi'
                  ? 'चमेली देवी ग्रुप ऑफ इंस्टिट्यूशन्स, इंदौर के लिए लोकल JSON से लाइव क्षमता और स्टॉप समय।'
                  : 'Local JSON sample stop sequences across Indore serving Chameli Devi Group of Institutions (CDGI Campus).'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(overview?.routes ?? []).map((route) => {
              const needsBus = route.capacity?.needsAdditionalBus;
              const routeBuses = route.buses ?? [];
              const primaryBus = routeBuses[0] ?? null;
              const cardPhoto = primaryBus?.photoUrl || route.primaryBusPhoto || '';
              return (
                <article
                  key={route.id}
                  className="rounded-lg border border-slate-200 bg-white overflow-hidden flex flex-col"
                >
                  <div className="h-44 bg-slate-100 relative">
                    {cardPhoto ? (
                      <img
                        src={cardPhoto}
                        alt={primaryBus ? `${primaryBus.busNumber} on ${route.name}` : route.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Bus className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">{route.routeCode}</span>
                        <span className="font-mono tabular-nums">
                          {route.estimatedDuration}
                          {route.totalDistanceKm ? ` · ${route.totalDistanceKm.toFixed(1)} km` : ''}
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-slate-900">
                        {lang === 'hi' && route.nameHi ? route.nameHi : route.name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        {route.startPoint} → {route.endPoint}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                        Dep {route.departureTime || route.stops?.[0]?.arrivalTime || '—'} → Arr {route.arrivalTime || route.stops?.[route.stops.length - 1]?.arrivalTime || '—'}
                      </p>
                      {route.operationalNote && (
                        <div className="mt-2 rounded bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] text-amber-900">
                          <strong>Update:</strong> {route.operationalNote}
                        </div>
                      )}

                      {routeBuses.length > 0 && (
                        <div className="mt-3 space-y-1.5 rounded-md border border-slate-100 bg-slate-50 px-3 py-2">
                          {routeBuses.map((rb) => (
                            <div
                              key={rb.id}
                              className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]"
                            >
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono font-bold text-white">
                                  {rb.busNumber}
                                </span>
                                {rb.vehicleNumberPlate && (
                                  <span className="rounded border border-amber-400 bg-amber-300 px-1.5 py-0.5 font-mono font-bold text-slate-950">
                                    {rb.vehicleNumberPlate}
                                  </span>
                                )}
                                <span className="truncate text-slate-600">
                                  {rb.driverName || 'Driver unassigned'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-mono text-slate-600 tabular-nums">
                                  {rb.occupiedSeats}/{rb.capacity}
                                </span>
                                {rb.campusStatus && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      rb.campusStatus === 'Entered Campus'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : rb.campusStatus === 'Left Campus'
                                          ? 'bg-slate-200 text-slate-800'
                                          : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {rb.campusStatus}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                        {(route.stops ?? []).map((st) => (
                          <li key={st.id} className="flex items-center justify-between gap-2 text-xs text-slate-700">
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{lang === 'hi' && st.nameHi ? st.nameHi : st.name}</span>
                              {st.distanceKm !== undefined && (
                                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                  ({st.distanceKm.toFixed(1)} km)
                                </span>
                              )}
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums inline-flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3" />
                              {st.arrivalTime}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-slate-100 pt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-slate-600">
                          {route.capacity?.occupiedSeats ?? 0} / {route.capacity?.usableCapacity ?? 0} occupied
                        </span>
                        <span className="text-emerald-700 font-semibold">
                          {route.capacity?.availableSeats ?? 0} free
                        </span>
                      </div>
                      {needsBus && (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t(lang, 'additionalBusAlert')} ({route.capacity?.extraRegistrations} waitlisted)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Automatic Rules Section */}
        <section id="rules" className="rounded-xl border border-slate-200 bg-white p-8">
          <h2 className="text-xl font-semibold text-slate-900">{t(lang, 'operationalRulesHeading')}</h2>
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { num: '01', text: t(lang, 'rule1') },
              { num: '02', text: t(lang, 'rule2') },
              { num: '03', text: t(lang, 'rule3') },
              { num: '04', text: t(lang, 'rule4') },
            ].map((rule) => (
              <div key={rule.num} className="space-y-1.5">
                <div className="font-mono text-xs font-semibold text-blue-700">{rule.num}.</div>
                <p className="text-sm text-slate-700 leading-relaxed">{rule.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-[1440px] px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            {t(lang, 'brand')} · Chameli Devi Group of Institutions (CDGI), Indore, Madhya Pradesh (Demo Operational Data)
          </span>
          <span>Local JSON Storage · No Database Required · English / हिंदी</span>
        </div>
      </footer>
    </div>
  );
}
