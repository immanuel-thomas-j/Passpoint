import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Keyboard,
  ShieldAlert,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { QrScanner } from '../components/QrScanner';
import { SelectMenu } from '../components/SelectMenu';
import { usePassPoint } from '../lib/store';
import type { CheckInResult } from '../types/passpoint';
import { VerdictBadge } from './DashboardPage';

export const CheckInPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { checkInPass, workshops, passes, checkInLogs, activeGate, isOnline } = usePassPoint();

  const [cameraActive, setCameraActive] = useState(false);
  const [manualInput, setManualInput] = useState(searchParams.get('code') || '');
  const [workshopFilter, setWorkshopFilter] = useState<string>('ALL');
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [processing, setProcessing] = useState(false);

  const runCheckIn = useCallback(
    async (value: string) => {
      if (!value.trim() || processing) return;
      setProcessing(true);
      try {
        const res = await checkInPass(value, workshopFilter === 'ALL' ? null : workshopFilter);
        setResult(res);
      } finally {
        setProcessing(false);
      }
    },
    [checkInPass, processing, workshopFilter]
  );

  useEffect(() => {
    const code = searchParams.get('code');
    if (code) setManualInput(code);
  }, [searchParams]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runCheckIn(manualInput);
  };

  const issuedSample = passes.find((p) => p.status === 'issued');
  const checkedInSample = passes.find((p) => p.status === 'checked_in');

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          Scanning at <span className="font-semibold text-slate-800">{activeGate}</span>
        </p>

        <SelectMenu
          value={workshopFilter}
          onChange={setWorkshopFilter}
          ariaLabel="Door workshop filter"
          align="right"
          className="w-full sm:w-64"
          options={[
            { value: 'ALL', label: 'Accept Any Workshop' },
            ...workshops.map((w) => ({
              value: w.id,
              label: `${w.code} — ${w.title}`,
              hint: w.room,
            })),
          ]}
        />
      </div>

      {/* Verdict Banner */}
      {result && <VerdictBanner result={result} onClear={() => setResult(null)} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <QrScanner
          active={cameraActive}
          onToggle={setCameraActive}
          onScan={(text) => {
            setManualInput(text);
            void runCheckIn(text);
          }}
        />

        {/* Manual / Fast Keyboard Entry */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[#273059]" />
                <h2 className="text-sm font-bold text-slate-900">Manual Pass / Roll No Entry</h2>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isOnline
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                }`}
              >
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {isOnline ? 'Online Verify' : 'Offline Queue'}
              </span>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-3">
              <input
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Paste QR token, Pass Code (PP-26-...), or Roll No"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm uppercase tracking-wide text-slate-900 outline-none focus:border-[#273059] focus:ring-2 focus:ring-[#273059]/10"
                autoFocus
              />
              <button
                type="submit"
                disabled={processing || !manualInput.trim()}
                className="w-full rounded-full bg-[#273059] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1e2547] disabled:opacity-50"
              >
                {processing
                  ? 'Checking Pass…'
                  : isOnline
                    ? 'Verify & Admit Student'
                    : 'Save Provisional Check-In (Offline)'}
              </button>
            </form>
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Sample Passes
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {issuedSample && (
                <button
                  type="button"
                  onClick={() => {
                    setManualInput(issuedSample.passCode);
                    void runCheckIn(issuedSample.passCode);
                  }}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Check In Unused ({issuedSample.passCode})
                </button>
              )}
              {checkedInSample && (
                <button
                  type="button"
                  onClick={() => {
                    setManualInput(checkedInSample.passCode);
                    void runCheckIn(checkedInSample.passCode);
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                >
                  Test Duplicate ({checkedInSample.passCode})
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setManualInput('INVALID-999');
                  void runCheckIn('INVALID-999');
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Test Invalid ID
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Scans at This Door */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">Recent Scans at {activeGate.split('—')[0].trim()}</h2>
          <span className="text-xs text-slate-500">Live door history</span>
        </div>
        <div className="divide-y divide-slate-100">
          {checkInLogs
            .filter((l) => l.gateName === activeGate)
            .slice(0, 5)
            .map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-slate-900">{log.passCode}</span>
                  <span className="ml-2 text-slate-600">{log.studentName || 'Unknown'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <VerdictBadge verdict={log.verdict} />
                  <span className="font-mono text-slate-400">
                    {new Date(log.scannedAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
          {checkInLogs.filter((l) => l.gateName === activeGate).length === 0 && (
            <div className="p-6 text-center text-xs text-slate-400">
              No scans recorded at this door yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const VerdictBanner: React.FC<{ result: CheckInResult; onClear: () => void }> = ({
  result,
  onClear,
}) => {
  const config: Record<
    CheckInResult['verdict'],
    { bg: string; border: string; text: string; title: string; icon: React.FC<{ className?: string }> }
  > = {
    accepted: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      text: 'text-emerald-950',
      title: 'VERIFIED — ADMIT STUDENT',
      icon: CheckCircle2,
    },
    provisional: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      text: 'text-amber-950',
      title: 'SAVED OFFLINE — PROVISIONAL ACCEPTANCE',
      icon: CloudOff,
    },
    duplicate_blocked: {
      bg: 'bg-rose-50',
      border: 'border-rose-200',
      text: 'text-rose-950',
      title: 'DUPLICATE BLOCKED — DO NOT ADMIT',
      icon: ShieldAlert,
    },
    conflict: {
      bg: 'bg-[#f3f5fb]',
      border: 'border-[#c5cde6]',
      text: 'text-[#1e2547]',
      title: 'MULTI-GATE CONFLICT DETECTED',
      icon: AlertTriangle,
    },
    invalid: {
      bg: 'bg-slate-100',
      border: 'border-slate-300',
      text: 'text-slate-900',
      title: 'INVALID PASS',
      icon: XCircle,
    },
    revoked: {
      bg: 'bg-rose-50',
      border: 'border-rose-300',
      text: 'text-rose-950',
      title: 'REVOKED PASS — DO NOT ADMIT',
      icon: XCircle,
    },
    workshop_mismatch: {
      bg: 'bg-orange-50',
      border: 'border-orange-200',
      text: 'text-orange-950',
      title: 'WRONG WORKSHOP DOOR',
      icon: AlertTriangle,
    },
  };

  const c = config[result.verdict];
  const Icon = c.icon;

  return (
    <div className={`rounded-2xl border ${c.border} ${c.bg} p-5 ${c.text} shadow-lg`}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <Icon className="mt-0.5 h-8 w-8 shrink-0" />
          <div>
            <p className="text-lg font-extrabold tracking-tight">{c.title}</p>
            <p className="mt-0.5 text-sm font-medium opacity-95">{result.message}</p>
            {result.pass && (
              <p className="mt-1.5 font-mono text-xs opacity-90">
                {result.pass.passCode} · {result.pass.studentName} ({result.pass.studentRollNo})
              </p>
            )}
            {result.previousGate && result.previousTime && (
              <p className="mt-1 text-xs font-semibold opacity-95">
                First used at: {result.previousGate} on{' '}
                {new Date(result.previousTime).toLocaleTimeString()}
              </p>
            )}
            {result.queueItemId && (
              <p className="mt-1 text-xs font-semibold opacity-90">
                Offline Ref: {result.queueItemId.slice(0, 12)}…
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-black/10 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-white"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};
