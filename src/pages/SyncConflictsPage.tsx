import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { usePassPoint } from '../lib/store';

export const SyncConflictsPage: React.FC = () => {
  const {
    offlineQueue,
    conflicts,
    isOnline,
    isSyncing,
    lastSyncedAt,
    pendingQueueCount,
    syncOfflineQueue,
    simulateMultiGateConflict,
    resolveConflict,
    user,
  } = usePassPoint();

  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const handleSyncNow = async () => {
    setSyncMessage(null);
    const res = await syncOfflineQueue();
    setSyncMessage(
      `Sync complete: ${res.synced} synced, ${res.conflicts} conflicts detected, ${res.failed} failed.`
    );
  };

  const handleSimulateConflict = async () => {
    const created = await simulateMultiGateConflict();
    if (created) {
      setSyncMessage(`Simulated multi-gate offline conflict for ${created.passCode}.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="min-w-0 text-xs text-slate-500">
          Review check-ins saved while offline and resolve simultaneous scans across gates.
        </p>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => void handleSimulateConflict()}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
            >
              <Zap className="h-3.5 w-3.5" />
              Simulate Multi-Gate Conflict
            </button>
          )}
          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={() => void handleSyncNow()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#273059] active:scale-[0.98] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1e2547] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing…' : `Sync Now (${pendingQueueCount})`}
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-xl border border-slate-200 bg-[#f3f5fb] px-4 py-2.5 text-xs font-semibold text-slate-900">
          {syncMessage}
        </div>
      )}

      {/* Status Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Database className="h-4 w-4 text-slate-900" /> Offline Queue
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{offlineQueue.length}</p>
          <p className="text-xs text-slate-500">{pendingQueueCount} waiting to sync</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <ShieldAlert className="h-4 w-4 text-rose-600" /> Open Conflicts
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {conflicts.filter((c) => c.status === 'open').length}
          </p>
          <p className="text-xs text-slate-500">Concurrent offline gate scans</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Last Sync
          </div>
          <p className="mt-2 text-lg font-bold text-slate-900">
            {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : 'Up to date'}
          </p>
          <p className="text-xs text-slate-500">
            Fallback: startup + online event + manual button
          </p>
        </div>
      </div>

      {/* Multi-Gate Conflict Resolution Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-slate-900" />
            <h2 className="text-sm font-bold text-slate-900">Multi-Gate Conflict Resolution</h2>
          </div>
          <span className="text-xs text-slate-500">
            Admin required to resolve ({user.role})
          </span>
        </div>

        {conflicts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No multi-gate conflicts detected.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {conflicts.map((c) => (
              <div key={c.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {c.passCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.status === 'open'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {c.status === 'open' ? 'Open Conflict' : c.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-700">{c.studentName}</p>
                  </div>
                  <p className="text-xs text-slate-400">
                    Detected {new Date(c.createdAt).toLocaleTimeString()}
                  </p>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <p className="font-bold text-slate-900">Scan A (Earlier)</p>
                    <p className="mt-1 text-slate-700">{c.firstGate}</p>
                    <p className="text-slate-500">
                      {c.firstOperator} · {new Date(c.firstScannedAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-[#f8f9fc] p-3 text-xs">
                    <p className="font-bold text-slate-900">Scan B (Offline Conflict)</p>
                    <p className="mt-1 text-slate-700">{c.secondGate}</p>
                    <p className="text-slate-500">
                      {c.secondOperator} · {new Date(c.secondScannedAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>

                {c.status === 'open' ? (
                  user.role === 'admin' ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        value={resolutionNotes[c.id] || ''}
                        onChange={(e) =>
                          setResolutionNotes((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="Audit note (e.g. verified student photo ID at Gate A)"
                        className="min-w-[240px] flex-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#273059]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void resolveConflict(
                            c.id,
                            'resolved_keep_first',
                            resolutionNotes[c.id] || 'Kept earlier scan as authoritative.'
                          )
                        }
                        className="rounded-full bg-emerald-600 active:scale-[0.98] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Keep Scan A
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void resolveConflict(
                            c.id,
                            'resolved_keep_second',
                            resolutionNotes[c.id] || 'Accepted second gate scan after ID check.'
                          )
                        }
                        className="rounded-full bg-[#273059] active:scale-[0.98] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e2547]"
                      >
                        Keep Scan B
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                      Pending Organizer review.
                    </p>
                  )
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    Resolved by <strong className="text-slate-900">{c.resolvedBy}</strong>:{' '}
                    {c.resolutionNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Offline Queue Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-slate-900">Pending Offline Check-Ins</h2>
          <p className="text-xs text-slate-500">
            Each scan gets a unique reference so retries never create duplicate entries.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Pass</th>
                <th className="px-5 py-3">Gate</th>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Scanned At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {offlineQueue.map((q) => (
                <tr key={q.id}>
                  <td className="px-5 py-3">
                    <p className="font-mono text-xs font-bold text-slate-900">
                      {q.passCode || q.qrOrCode.slice(0, 12)}
                    </p>
                    <p className="text-xs text-slate-500">{q.studentName || '—'}</p>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">{q.gateName}</td>
                  <td className="px-5 py-3 font-mono text-[11px] text-slate-500">
                    {q.idempotencyKey.slice(0, 14)}…
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        q.status === 'synced'
                          ? 'bg-emerald-50 text-emerald-700'
                          : q.status === 'conflict'
                            ? 'bg-[#f3f5fb] text-slate-900'
                            : q.status === 'failed'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {q.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {new Date(q.scannedAt).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {offlineQueue.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-400">
              No offline check-ins queued yet. Toggle <strong className="text-slate-900">Simulate Offline</strong> in the top
              bar and check in a student to verify durable queuing.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
