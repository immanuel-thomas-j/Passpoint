import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Download,
  RotateCcw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { usePassPoint } from '../lib/store';

export const SettingsAuthPage: React.FC = () => {
  const {
    user,
    activeGate,
    notifications,
    markAllNotificationsRead,
    exportPassesCsv,
    exportFullBackupJson,
    resetAllData,
  } = usePassPoint();

  const [pushStatus, setPushStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const handleEnablePush = async () => {
    if (typeof Notification === 'undefined') {
      setPushStatus('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushStatus(perm);
    if (perm === 'granted') {
      new Notification('PassPoint Alerts Enabled', {
        body: 'You will receive browser alerts for check-in updates and conflicts.',
        icon: '/passpoint-icon.svg',
      });
    }
  };

  const isAdmin = user.role === 'admin';
  const isStaff = user.role === 'admin' || user.role === 'volunteer';

  const visibleNotifications = isAdmin
    ? notifications
    : notifications.filter(
        (n) => n.recipientEmail.toLowerCase() === user.email.toLowerCase() || n.eventType === 'event_update'
      );

  return (
    <div className="space-y-6">
      <p className="text-xs text-slate-500">
        {isAdmin
          ? 'Manage your organizer profile, browser alerts, and event data exports.'
          : isStaff
            ? 'Manage your gate volunteer profile and notification alerts.'
            : 'Manage your student profile and workshop alerts.'}
      </p>

      {/* Profile & Alerts */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Account Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f3f5fb] text-[#273059] ring-1 ring-[#e6eaf6]">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">{user.fullName}</h2>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[#f8f9fc] text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Role</span>
              <span className="font-semibold capitalize text-slate-900">{user.role}</span>
            </div>
            {isStaff && (
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-500">Assigned Gate</span>
                <span className="font-semibold text-slate-900">{activeGate}</span>
              </div>
            )}
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Account Type</span>
              <span className="font-semibold text-slate-900">
                {user.isDemo ? 'Demo Session' : 'Verified Account'}
              </span>
            </div>
          </div>
        </div>

        {/* Browser Alerts Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f3f5fb] text-[#273059] ring-1 ring-[#e6eaf6]">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Browser Alerts</h2>
                <p className="text-xs text-slate-500">
                  Optional desktop or mobile notifications
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {isAdmin
                ? 'Receive instant browser alerts when multi-gate conflicts or offline sync updates arrive.'
                : isStaff
                  ? 'Stay notified when your offline check-ins finish syncing after Wi-Fi reconnects.'
                  : 'Get notified when your workshop pass is issued or updated.'}
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Status: <strong className="capitalize text-slate-900">{pushStatus}</strong>
            </span>
            <button
              type="button"
              onClick={() => void handleEnablePush()}
              className="rounded-full bg-[#273059] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1e2547]"
            >
              {pushStatus === 'granted' ? 'Send Test Alert' : 'Enable Alerts'}
            </button>
          </div>
        </div>
      </div>

      {/* Admin-Only Data Management */}
      {isAdmin && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#273059]" />
            <h2 className="text-sm font-bold text-slate-900">Event Data & Backups</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Export your attendee roster or save a full snapshot of passes, logs, and conflicts.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={exportPassesCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export Roster CSV
            </button>
            <button
              type="button"
              onClick={exportFullBackupJson}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#273059] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1e2547]"
            >
              <Download className="h-3.5 w-3.5" /> Download Backup JSON
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Reset local demo dataset back to initial sample data?')) {
                  void resetAllData();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Sample Data
            </button>
          </div>
        </div>
      )}

      {/* Recent Notifications */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-slate-900">Recent Notifications</h2>
          {visibleNotifications.some((n) => !n.read) && (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="text-xs font-semibold text-[#273059] hover:underline"
            >
              Mark all read
            </button>
          )}
        </div>
        {visibleNotifications.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            You have no notifications yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleNotifications.slice(0, 10).map((n) => (
              <div key={n.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900">{n.subject}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{n.body}</p>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{new Date(n.createdAt).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
