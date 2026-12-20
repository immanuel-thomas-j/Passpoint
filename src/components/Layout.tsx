import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Bell,
  ChevronDown,
  CloudOff,
  LayoutDashboard,
  Layers,
  LogIn,
  LogOut,
  Menu,
  QrCode,
  RefreshCw,
  Settings,
  Ticket,
  User,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { usePassPoint } from '../lib/store';
import { GATES, type UserRole } from '../types/passpoint';
import { SelectMenu } from './SelectMenu';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  roles: UserRole[];
  section?: 'primary' | 'operations' | 'management';
  badge?: number;
}

const ROLE_HOME: Record<UserRole, string> = {
  admin: '/dashboard',
  volunteer: '/check-in',
  student: '/my-passes',
};

const ROLE_SUBTITLE: Record<UserRole, string> = {
  admin: 'Event Administrator',
  volunteer: 'Gate Volunteer',
  student: 'Student Attendee',
};

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/passes': 'Passes',
  '/check-in': 'Check-In Desk',
  '/sync': 'Offline & Conflicts',
  '/my-passes': 'My Passes',
  '/workshops': 'Workshops',
  '/profile': 'My Profile',
  '/settings': 'Account & Preferences',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'PP';
}

export const Layout: React.FC = () => {
  const {
    isAuthenticated,
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    isSyncing,
    activeGate,
    setActiveGate,
    pendingQueueCount,
    openConflictCount,
    unreadNotifCount,
    notifications,
    markAllNotificationsRead,
    user,
    signOut,
    syncOfflineQueue,
  } = usePassPoint();

  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [opsOpen, setOpsOpen] = useState(true);
  const [mgmtOpen, setMgmtOpen] = useState(true);

  const isDoorContext = location.pathname === '/check-in' || location.pathname === '/sync';
  const currentTitle = PAGE_TITLES[location.pathname] || 'PassPoint';

  const allNavItems: NavItem[] = [
    {
      to: '/dashboard',
      label: 'Dashboard',
      shortLabel: 'Dashboard',
      icon: LayoutDashboard,
      roles: ['admin'],
      section: 'primary',
    },
    {
      to: '/my-passes',
      label: 'My Passes',
      shortLabel: 'Passes',
      icon: UserCheck,
      roles: ['student'],
      section: 'primary',
    },
    {
      to: '/passes',
      label: 'Passes & QR',
      shortLabel: 'Passes',
      icon: Ticket,
      roles: ['admin', 'volunteer'],
      section: 'operations',
    },
    {
      to: '/check-in',
      label: 'Check-In Desk',
      shortLabel: 'Scan',
      icon: QrCode,
      roles: ['admin', 'volunteer'],
      section: 'operations',
    },
    {
      to: '/sync',
      label: 'Offline & Conflicts',
      shortLabel: 'Sync',
      icon: Activity,
      roles: ['admin', 'volunteer'],
      section: 'operations',
      badge: pendingQueueCount + openConflictCount,
    },
    {
      to: '/workshops',
      label: 'Workshops',
      shortLabel: 'Sessions',
      icon: Layers,
      roles: ['admin', 'volunteer', 'student'],
      section: 'management',
    },
    {
      to: '/profile',
      label: 'Profile',
      shortLabel: 'Profile',
      icon: User,
      roles: ['admin', 'volunteer', 'student'],
      section: 'management',
    },
    {
      to: '/settings',
      label: 'Settings',
      shortLabel: 'Settings',
      icon: Settings,
      roles: ['admin', 'volunteer', 'student'],
      section: 'management',
    },
  ];

  const navItems = allNavItems.filter((item) => item.roles.includes(user.role));
  const primaryItems = navItems.filter((i) => i.section === 'primary');
  const opsItems = navItems.filter((i) => i.section === 'operations');
  const mgmtItems = navItems.filter((i) => i.section === 'management');

  // Public layout (Home & Login)
  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#f8f9fb] text-slate-900">
        <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1e2547] active:scale-[0.98] text-white">
                <Ticket className="h-4 w-4" />
              </div>
              <span className="text-base font-bold tracking-tight text-slate-900">PassPoint</span>
            </Link>

            {location.pathname === '/' && (
              <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
                <a href="#events" className="transition hover:text-slate-900">
                  Events
                </a>
                <a href="#schedule" className="transition hover:text-slate-900">
                  Schedule
                </a>
                <a href="#how-it-works" className="transition hover:text-slate-900">
                  How it works
                </a>
              </nav>
            )}

            <div className="flex items-center gap-3">
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                  isOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isOnline ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {isOnline ? 'Connected' : 'Offline-ready'}
              </span>
              {location.pathname !== '/login' && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1e2547] active:scale-[0.98] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#273059]"
                >
                  <LogIn className="h-4 w-4" />
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </main>

        <footer className="no-print border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1e2547] text-white">
                  <Ticket className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-bold text-slate-900">PassPoint</span>
              </div>
              <p className="text-xs text-slate-500">
                Event registration, digital passes, and offline-ready gate verification.
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
              <a href="/#events" className="hover:text-slate-900">
                Events
              </a>
              <a href="/#schedule" className="hover:text-slate-900">
                Schedule
              </a>
              <a href="/#how-it-works" className="hover:text-slate-900">
                How it works
              </a>
              <Link to="/login" className="text-[#1e2547] hover:text-[#273059]">
                Sign in
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    );
  }

  const handleSignOut = async () => {
    setMobileOpen(false);
    await signOut();
    navigate('/');
  };

  const gateOptions = GATES.map((g) => ({
    value: g,
    label: g.split('—')[0].trim(),
    hint: g.split('—')[1]?.trim(),
  }));

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) =>
          `flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition ${
            isActive
              ? 'bg-[#eaf1f8] font-semibold text-[#1d4e78] ring-1 ring-[#d3e2ef]'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <span className="flex items-center gap-2.5 truncate">
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#1d4e78]' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge ? (
              <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                {item.badge}
              </span>
            ) : null}
          </>
        )}
      </NavLink>
    );
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-white text-slate-900">
      {/* Brand */}
      <Link
        to={ROLE_HOME[user.role]}
        onClick={() => setMobileOpen(false)}
        className="flex items-center gap-3 border-b border-slate-100 px-4 py-4"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1e2547] active:scale-[0.98] text-white">
          <Ticket className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight text-slate-900">PassPoint</p>
          <p className="truncate text-[11px] text-slate-500">Campus Event Desk</p>
        </div>
      </Link>

      {/* Navigation (scrollable independently only if needed) */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {primaryItems.length > 0 && (
          <div className="space-y-1">{primaryItems.map(renderNavLink)}</div>
        )}

        {opsItems.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setOpsOpen((v) => !v)}
              className="mb-1.5 flex w-full items-center justify-between px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
            >
              <span>Gate Operations</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${opsOpen ? '' : '-rotate-90'}`}
              />
            </button>
            {opsOpen && <div className="space-y-0.5">{opsItems.map(renderNavLink)}</div>}
          </div>
        )}

        {mgmtItems.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setMgmtOpen((v) => !v)}
              className="mb-1.5 flex w-full items-center justify-between px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
            >
              <span>Event Management</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${mgmtOpen ? '' : '-rotate-90'}`}
              />
            </button>
            {mgmtOpen && <div className="space-y-0.5">{mgmtItems.map(renderNavLink)}</div>}
          </div>
        )}
      </nav>

      {/* Profile Footer (No in-app role switcher — must sign out to change roles) */}
      <div className="space-y-2.5 border-t border-slate-100 p-3">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e2547] text-[11px] font-bold text-white">
            {getInitials(user.fullName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-900">{user.fullName}</p>
            <p className="truncate text-[10px] font-medium text-[#1d4e78]">
              {ROLE_SUBTITLE[user.role]}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-rose-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  const mobileBottomTabs = navItems.slice(0, 5);

  return (
    /* FIXED VIEWPORT-LOCKED SHELL: Sidebar & Header NEVER scroll with main content */
    <div className="flex h-screen overflow-hidden bg-[#f2f6fa] text-slate-900 lg:gap-3 lg:p-3">
      {/* Desktop Floating Fixed Sidebar */}
      <aside className="no-print hidden h-full w-60 shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Right Column: Fixed Header + Independent Scrollable Content */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden lg:gap-3">
        {/* Sleek Floating Top Header */}
        <header className="no-print z-30 flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-2.5 lg:rounded-2xl lg:border lg:px-5 lg:shadow-xs">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <p className="hidden text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:block">
                PassPoint / {currentTitle}
              </p>
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDoorContext && (
              <>
                <SelectMenu
                  value={activeGate}
                  onChange={setActiveGate}
                  options={gateOptions}
                  ariaLabel="Select active gate"
                  align="right"
                  className="w-28 sm:w-32"
                />
                <button
                  type="button"
                  onClick={() => setSimulatedOffline(!simulatedOffline)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    simulatedOffline
                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CloudOff className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {simulatedOffline ? 'Resume Wi-Fi' : 'Test Offline'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (isOnline && pendingQueueCount > 0) void syncOfflineQueue();
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                isSyncing
                  ? 'border-slate-200 bg-[#eaf1f8] text-[#1d4e78]'
                  : isOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {isSyncing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : isOnline ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isSyncing
                  ? 'Syncing…'
                  : isOnline
                    ? pendingQueueCount > 0
                      ? `Online (${pendingQueueCount})`
                      : 'Online'
                    : `Offline (${pendingQueueCount})`}
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-80">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                    <span className="text-xs font-bold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      className="text-[11px] font-semibold text-[#1d4e78] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.slice(0, 8).map((n) => (
                      <div key={n.id} className={`p-3 ${n.read ? 'bg-white' : 'bg-[#f2f6fa]'}`}>
                        <p className="text-xs font-semibold text-slate-900">{n.subject}</p>
                        <p className="mt-0.5 text-[11px] text-slate-600">{n.body}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {new Date(n.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Independent Scrollable Main Content */}
        <div id="passpoint-scroll-pane" className="flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-4 pb-24 lg:px-1 lg:py-0 lg:pb-6">
            {!isOnline && (
              <div className="no-print mb-4 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                <div className="flex items-center gap-2">
                  <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>Offline — Check-ins are saved on this device and sync automatically.</span>
                </div>
                {simulatedOffline && (
                  <button
                    type="button"
                    onClick={() => setSimulatedOffline(false)}
                    className="shrink-0 rounded-full bg-[#1e2547] active:scale-[0.98] px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    Reconnect
                  </button>
                )}
              </div>
            )}

            <div className="flex-1">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <Outlet />
              </motion.div>
            </div>

            <footer className="no-print mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-200/70 py-4 text-[11px] text-slate-500 sm:flex-row">
              <span>
                <strong className="text-slate-700">PassPoint</strong> · Campus Event Pass & Check-In
              </span>
              <span>Annual Tech Fest</span>
            </footer>
          </div>
        </div>

        {/* Mobile Bottom Navigation */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white px-1 py-1.5 lg:hidden">
          {mobileBottomTabs.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[10px] font-medium transition ${
                    isActive ? 'text-[#1d4e78]' : 'text-slate-500'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`rounded-lg p-1.5 ${
                        isActive ? 'bg-[#eaf1f8] text-[#1d4e78]' : 'text-slate-500'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span>{item.shortLabel}</span>
                    {item.badge ? (
                      <span className="absolute right-1 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
