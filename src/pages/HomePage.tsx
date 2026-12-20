import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Database,
  GraduationCap,
  MapPin,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { QrCodeView } from '../components/QrCodeView';
import { usePassPoint } from '../lib/store';
import type { UserRole } from '../types/passpoint';

const ROLE_DEST: Record<UserRole, string> = {
  admin: '/dashboard',
  volunteer: '/check-in',
  student: '/my-passes',
};

const WORKSHOP_CATEGORIES: Record<string, string> = {
  'WS-01': 'Artificial Intelligence',
  'WS-02': 'Cloud & Edge',
  'WS-03': 'Cybersecurity',
  'WS-04': 'Embedded Systems',
};

function initials(name: string): string {
  return name
    .replace(/^(Dr\.|Prof\.)\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export const HomePage: React.FC = () => {
  const { isAuthenticated, user, workshops, passes, isOnline } = usePassPoint();
  const navigate = useNavigate();

  const activeEventsCount = workshops.filter((w) => w.isActive).length;
  const activePasses = passes.filter((p) => p.status !== 'revoked');
  const totalRegistrations = activePasses.length;
  const passesIssued = activePasses.length;
  const verifiedCheckIns = passes.filter(
    (p) => p.status === 'checked_in' || p.status === 'conflict'
  ).length;

  // Use a real pass from the store for the hero digital ticket preview
  const featuredPass =
    passes.find((p) => p.status === 'checked_in') || passes[0] || null;
  const featuredWorkshop = featuredPass
    ? workshops.find((w) => w.id === featuredPass.workshopId)
    : workshops[0];

  const handleRoleAction = (role: UserRole) => {
    if (isAuthenticated) {
      navigate(ROLE_DEST[user.role]);
      return;
    }
    navigate(`/login?role=${role}`);
  };

  const roles: Array<{
    role: UserRole;
    title: string;
    desc: string;
    cta: string;
    icon: React.FC<{ className?: string }>;
    iconBg: string;
  }> = [
    {
      role: 'admin',
      title: 'Organizer',
      desc: 'Manage events, registrations, analytics and gates.',
      cta: 'Organizer Portal',
      icon: ShieldCheck,
      iconBg: 'bg-[#eef1f7] text-[#1e2547] ring-slate-200',
    },
    {
      role: 'volunteer',
      title: 'Gate Operator',
      desc: 'Scan passes, verify entries and manage offline queues.',
      cta: 'Gate Portal',
      icon: UserCheck,
      iconBg: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    },
    {
      role: 'student',
      title: 'Student',
      desc: 'Discover workshops, register and access digital passes.',
      cta: 'Student Portal',
      icon: GraduationCap,
      iconBg: 'bg-slate-100 text-slate-800 ring-slate-200',
    },
  ];

  const offlineSteps = [
    {
      step: '01',
      title: 'Scan',
      subtitle: 'Verify passes.',
      desc: 'Validate QR codes instantaneously at the door using any device camera or pass code lookup.',
      icon: ScanLine,
    },
    {
      step: '02',
      title: 'Store',
      subtitle: 'Save offline.',
      desc: 'When Wi-Fi drops, every entry is written safely to local device storage with duplicate protection.',
      icon: Database,
    },
    {
      step: '03',
      title: 'Sync',
      subtitle: 'Reconcile later.',
      desc: 'Once connectivity returns, queued check-ins sync automatically and flag any cross-gate conflicts.',
      icon: RefreshCw,
    },
  ];

  const howItWorks = [
    {
      num: '1',
      title: 'Register for an event',
      desc: 'Pick a workshop with open seats and submit student details.',
    },
    {
      num: '2',
      title: 'Receive a digital QR pass',
      desc: 'Get a unique, scannable pass ready to download or print.',
    },
    {
      num: '3',
      title: 'Scan at the gate',
      desc: 'Gate operators verify entry in seconds, online or offline.',
    },
    {
      num: '4',
      title: 'Track attendance',
      desc: 'Organizers monitor live occupancy and resolve conflicts centrally.',
    },
  ];

  return (
    <div className="space-y-14 pb-8">
      {/* 1. HERO SECTION — Architectural Line Grid + Bento Pass & Gate Preview */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9 lg:p-10">
        {/* Crisp architectural line grid background (flat, no gradients) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              'linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Headline + CTAs + Live Event Stats */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-2xs">
              {isOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Connected · Offline-ready</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-600" />
                  <span>Offline Mode · Ready to scan</span>
                </>
              )}
            </div>

            <h1 className="mt-5 text-3xl font-bold leading-[1.1] tracking-tight text-slate-900 sm:text-4xl lg:text-[44px]">
              One pass. Every entry.{' '}
              <span className="text-[#1e2547] underline decoration-slate-300 decoration-4 underline-offset-8">
                Even offline.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Manage event registrations, digital passes and workshop access from one platform.
              Verify attendees instantly, prevent duplicate entries and keep gates running without
              internet.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#events"
                className="inline-flex items-center gap-2 rounded-full bg-[#1e2547] active:scale-[0.98] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#273059]"
              >
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#portals"
                className="inline-flex items-center rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                Access Portal
              </a>
            </div>

            {/* Live Event Statistics integrated into Hero */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-2xs">
                <p className="text-[11px] font-medium text-slate-500">Active events</p>
                <p className="mt-0.5 text-lg font-bold text-slate-900">{activeEventsCount}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-2xs">
                <p className="text-[11px] font-medium text-slate-500">Registrations</p>
                <p className="mt-0.5 text-lg font-bold text-slate-900">{totalRegistrations}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-2xs">
                <p className="text-[11px] font-medium text-slate-500">Passes issued</p>
                <p className="mt-0.5 text-lg font-bold text-[#1e2547]">{passesIssued}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-2xs">
                <p className="text-[11px] font-medium text-slate-500">Checked in</p>
                <p className="mt-0.5 text-lg font-bold text-emerald-700">{verifiedCheckIns}</p>
              </div>
            </div>
          </div>

          {/* Right Column: Bento Pass Card + Mini Verification Strip */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-md">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#1e2547]">
                    Digital Event Pass
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {featuredWorkshop?.title || 'Annual Tech Fest'}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  {featuredPass?.status === 'checked_in' ? 'Verified' : 'Valid'}
                </span>
              </div>

              <div className="my-4 flex items-center gap-5 rounded-xl border border-dashed border-slate-300 bg-[#f8f9fb] p-4">
                <div className="shrink-0">
                  <QrCodeView
                    value={featuredPass?.qrToken || 'PP-26-PREVIEW'}
                    size={112}
                  />
                </div>
                <div className="min-w-0 space-y-2 text-xs">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      Attendee
                    </p>
                    <p className="truncate font-bold text-slate-900">
                      {featuredPass?.studentName || 'Sample Attendee'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      Pass ID
                    </p>
                    <p className="font-mono font-semibold text-[#1e2547]">
                      {featuredPass?.passCode || 'PP-26-DEMO01'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      Venue · Gate
                    </p>
                    <p className="truncate font-medium text-slate-700">
                      {featuredWorkshop?.room || 'Main Auditorium'} ·{' '}
                      {featuredPass?.checkedInGate?.split('—')[0].trim() || 'Gate A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Mini Gate Verification Bento Footer */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#f8f9fb] px-3 py-2">
                  <ScanLine className="h-4 w-4 shrink-0 text-[#1e2547]" />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-slate-900">
                      Duplicate guard
                    </p>
                    <p className="truncate text-[10px] text-slate-500">Blocks repeat scans</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#f8f9fb] px-3 py-2">
                  <Database className="h-4 w-4 shrink-0 text-[#1e2547]" />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-slate-900">
                      Local queue
                    </p>
                    <p className="truncate text-[10px] text-slate-500">Syncs on reconnect</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CHOOSE YOUR PORTAL */}
      <section id="portals" className="scroll-mt-24">
        <div className="mb-5">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Choose your portal</h2>
          <p className="mt-1 text-sm text-slate-500">
            Dedicated access tailored to each role in your event.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {roles.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.role}
                type="button"
                onClick={() => handleRoleAction(item.role)}
                className="group flex w-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-2xs transition hover:border-slate-400 hover:shadow-md"
              >
                <div>
                  <div
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${item.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.desc}</p>
                </div>

                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1e2547] transition group-hover:translate-x-0.5">
                  {item.cta}
                  <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. UPCOMING EVENTS & WORKSHOPS */}
      <section id="events" className="scroll-mt-24">
        <div id="schedule" className="mb-5 flex scroll-mt-24 flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Upcoming events & workshops
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Live seat availability across scheduled technical sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleRoleAction('student')}
            className="text-sm font-semibold text-[#1e2547] hover:text-[#273059]"
          >
            Open Student Portal →
          </button>
        </div>

        {workshops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No workshops are currently scheduled. Check back soon.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {workshops.map((w) => {
              const registered = passes.filter(
                (p) => p.workshopId === w.id && p.status !== 'revoked'
              ).length;
              const available = Math.max(0, w.capacity - registered);
              const pct = Math.min(100, Math.round((registered / w.capacity) * 100));
              const isFull = available === 0;
              const isFillingFast = !isFull && pct >= 75;
              const category = WORKSHOP_CATEGORIES[w.code] || 'Technical Session';

              const dateLabel = new Date(w.startTime).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              });
              const startTime = new Date(w.startTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              const endTime = new Date(w.endTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={w.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-slate-300 hover:shadow-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-[#eef1f7] px-2.5 py-0.5 text-xs font-semibold text-[#1e2547]">
                        {category}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isFull
                            ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                            : isFillingFast
                              ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        }`}
                      >
                        {isFull ? 'Full' : isFillingFast ? 'Filling Fast' : 'Registration Open'}
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900">{w.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                      {w.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                        {dateLabel} · {startTime} – {endTime}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {w.room}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-600">
                          {registered} / {w.capacity} registered
                        </span>
                        <span className="font-semibold text-slate-900">
                          {available} seats available
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isFull ? 'bg-rose-500' : 'bg-[#1e2547]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                          {initials(w.speaker)}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{w.speaker}</p>
                          <p className="text-[11px] text-slate-500">Instructor</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => handleRoleAction('student')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1e2547] active:scale-[0.98] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#273059] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        {isFull ? 'Waitlist Full' : 'Reserve your seat'}
                        {!isFull && <ArrowRight className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. OFFLINE-FIRST RELIABILITY SECTION */}
      <section className="rounded-2xl border border-slate-200 bg-[#f1f4f9] p-6 sm:p-9">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#1e2547]">
              Built for unreliable networks
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
              Offline-ready
            </span>
          </div>
          <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Your gates never have to stop.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            PassPoint stores offline check-ins locally and synchronizes them when connectivity
            returns — keeping queues moving even when auditorium Wi-Fi drops.
          </p>
        </div>

        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {offlineSteps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#eef1f7] text-[#1e2547]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-300">{item.step}</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs font-semibold text-[#1e2547]">{item.subtitle}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. HOW PASSPOINT WORKS */}
      <section id="how-it-works" className="scroll-mt-24">
        <div className="mb-6">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">How PassPoint works</h2>
          <p className="mt-1 text-sm text-slate-500">
            From registration to verified attendance in four simple steps.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {howItWorks.map((item) => (
            <div
              key={item.num}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1e2547] text-xs font-bold text-white">
                {item.num}
              </span>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
