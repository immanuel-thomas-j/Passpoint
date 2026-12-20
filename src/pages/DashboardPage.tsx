import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  Clock,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePassPoint } from '../lib/store';
import { GATES } from '../types/passpoint';

export const DashboardPage: React.FC = () => {
  const {
    workshops,
    passes,
    checkInLogs,
    conflicts,
    pendingQueueCount,
    openConflictCount,
    exportPassesCsv,
    simulateMultiGateConflict,
    syncOfflineQueue,
    isOnline,
  } = usePassPoint();

  const [refreshing, setRefreshing] = useState(false);

  const totalCapacity = useMemo(
    () => workshops.reduce((sum, w) => sum + w.capacity, 0),
    [workshops]
  );

  const activePasses = useMemo(
    () => passes.filter((p) => p.status !== 'revoked'),
    [passes]
  );

  const checkedInCount = useMemo(
    () => passes.filter((p) => p.status === 'checked_in' || p.status === 'conflict').length,
    [passes]
  );

  const blockedDuplicates = useMemo(
    () => checkInLogs.filter((l) => l.verdict === 'duplicate_blocked').length,
    [checkInLogs]
  );

  const remainingSeats = Math.max(0, totalCapacity - activePasses.length);

  const workshopChartData = useMemo(
    () =>
      workshops.map((w) => {
        const wsPasses = passes.filter((p) => p.workshopId === w.id && p.status !== 'revoked');
        const checked = wsPasses.filter(
          (p) => p.status === 'checked_in' || p.status === 'conflict'
        ).length;
        return {
          name: w.code,
          CheckedIn: checked,
          Issued: wsPasses.length,
        };
      }),
    [workshops, passes]
  );

  const gateStatusList = useMemo(
    () =>
      GATES.map((gate) => {
        const scans = checkInLogs.filter(
          (l) => l.gateName === gate && (l.verdict === 'accepted' || l.verdict === 'provisional')
        ).length;
        const gateConflicts = conflicts.filter(
          (c) => c.status === 'open' && (c.firstGate === gate || c.secondGate === gate)
        ).length;
        return {
          name: gate.split('—')[0].trim(),
          room: gate.split('—')[1]?.trim() || '',
          scans,
          gateConflicts,
          state: gateConflicts > 0 ? 'CONFLICT' : isOnline ? 'HEALTHY' : 'OFFLINE',
        };
      }),
    [checkInLogs, conflicts, isOnline]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    if (isOnline && pendingQueueCount > 0) {
      await syncOfflineQueue();
    }
    setTimeout(() => setRefreshing(false), 350);
  };

  return (
    <div className="space-y-4">
      {/* Intro Line + Right Actions (matches clean reference layout) */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          Live event overview across connected workshops, passes, and auditorium doors.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void simulateMultiGateConflict()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1d6fa3] active:scale-[0.98] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#175b86]"
          >
            <Activity className="h-3.5 w-3.5" />
            Simulate Conflict
          </button>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Metrics
          </button>
        </div>
      </div>

      {/* 4 Clean White Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Workshops & Capacity</span>
            <Building2 className="h-4 w-4 text-[#1d6fa3]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
            {workshops.length} Workshops
          </p>
          <p className="mt-1 text-xs text-slate-500">{totalCapacity} total seats available</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Duplicate Attempts</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-rose-700">
            {blockedDuplicates} Blocked
          </p>
          <p className="mt-1 text-xs text-slate-500">
            +{openConflictCount} multi-gate conflicts open
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Offline Sync Queue</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
            {pendingQueueCount} Pending
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isOnline ? 'Connected · auto-sync active' : 'Saved on this device'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Issued Passes</span>
            <Ticket className="h-4 w-4 text-[#1d6fa3]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-[#1d6fa3]">
            {activePasses.length} Passes
          </p>
          <p className="mt-1 text-xs text-slate-500">{remainingSeats} seats remaining</p>
        </div>
      </div>

      {/* Tinted Summary Banner (matches Expected Network Impact card) */}
      <div className="rounded-2xl border border-[#d6e4f0] bg-[#edf4fa] p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Live Auditorium Readiness Summary
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Real-time check-in progress across {workshops.length} technical workshops and 4 gates.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportPassesCsv}
              className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Export Roster CSV
            </button>
            <Link
              to="/sync"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1d6fa3] active:scale-[0.98] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#175b86]"
            >
              Review Conflicts <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="text-[11px] font-medium text-slate-500">Checked In</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{checkedInCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="text-[11px] font-medium text-slate-500">Arrival Rate</p>
            <p className="mt-1 text-xl font-bold text-[#1d6fa3]">
              {activePasses.length
                ? `${Math.round((checkedInCount / activePasses.length) * 100)}%`
                : '0%'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="text-[11px] font-medium text-slate-500">Open Seats</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{remainingSeats}</p>
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Grid: Chart (7 cols) + Gate Health List (5 cols) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Workshop Attendance Comparison
              </h2>
              <p className="text-xs text-slate-500">Issued passes vs checked-in attendees</p>
            </div>
            <Link to="/workshops" className="text-xs font-semibold text-[#1d6fa3] hover:underline">
              View Sessions →
            </Link>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workshopChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Issued" fill="#1d6fa3" radius={[4, 4, 0, 0]} />
                <Bar dataKey="CheckedIn" fill="#1e2547" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Gate Health Status</h2>
            <Link to="/check-in" className="text-xs font-semibold text-[#1d6fa3] hover:underline">
              Open Desk
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {gateStatusList.map((g) => (
              <div key={g.name} className="flex items-center justify-between py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">{g.name}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {g.room} · {g.scans} scans · {g.gateConflicts} conflicts
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    g.state === 'CONFLICT'
                      ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                      : g.state === 'OFFLINE'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        : 'bg-[#eaf1f8] text-[#1d4e78] ring-1 ring-[#d3e2ef]'
                  }`}
                >
                  {g.state}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Check-In Activity */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">Recent Check-In Activity</h2>
          <Link to="/passes" className="text-xs font-semibold text-[#1d6fa3] hover:underline">
            All Passes →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-2.5">Pass / Student</th>
                <th className="px-5 py-2.5">Gate</th>
                <th className="px-5 py-2.5">Source</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {checkInLogs.slice(0, 6).map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-2.5">
                    <p className="font-mono text-xs font-semibold text-slate-900">{log.passCode}</p>
                    <p className="text-xs text-slate-500">{log.studentName || 'Unknown'}</p>
                  </td>
                  <td className="px-5 py-2.5 text-xs text-slate-600">{log.gateName}</td>
                  <td className="px-5 py-2.5 text-xs text-slate-500">
                    {log.source === 'offline_sync' ? 'Offline Queue' : 'Online'}
                  </td>
                  <td className="px-5 py-2.5">
                    <VerdictBadge verdict={log.verdict} />
                  </td>
                  <td className="px-5 py-2.5 font-mono text-xs text-slate-500">
                    {new Date(log.scannedAt).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const VerdictBadge: React.FC<{ verdict: string }> = ({ verdict }) => {
  const styles: Record<string, string> = {
    accepted: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    provisional: 'bg-amber-50 text-amber-800 ring-amber-200',
    duplicate_blocked: 'bg-rose-50 text-rose-700 ring-rose-200',
    conflict: 'bg-rose-50 text-rose-700 ring-rose-200',
    invalid: 'bg-slate-100 text-slate-700 ring-slate-200',
    revoked: 'bg-slate-200 text-slate-800 ring-slate-300',
    workshop_mismatch: 'bg-orange-50 text-orange-700 ring-orange-200',
  };
  const labels: Record<string, string> = {
    accepted: 'VERIFIED',
    provisional: 'PROVISIONAL',
    duplicate_blocked: 'DUPLICATE',
    conflict: 'CONFLICT',
    invalid: 'INVALID',
    revoked: 'REVOKED',
    workshop_mismatch: 'WRONG DOOR',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ${
        styles[verdict] || styles.invalid
      }`}
    >
      {labels[verdict] || verdict}
    </span>
  );
};
