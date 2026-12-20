import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarClock, CheckCircle2, MapPin, Plus, Ticket, User } from 'lucide-react';
import { QrCodeView } from '../components/QrCodeView';
import { usePassPoint } from '../lib/store';
import { DEPARTMENTS } from '../types/passpoint';

export const StudentPassesPage: React.FC = () => {
  const { user, passes, workshops, issuePass } = usePassPoint();

  // Strictly read from single stored Profile (no repeated Name / Roll No / Section inputs!)
  const studentEmail = user.email;
  const studentName = user.fullName;
  const rollNo = user.studentId || '';
  const department = user.department || DEPARTMENTS[0];
  const section = user.section || '';
  const profileIncomplete = !studentName || !rollNo;

  const [workshopId, setWorkshopId] = useState<string>(workshops[0]?.id || 'ws-ai');
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const myPasses = useMemo(
    () =>
      passes.filter(
        (p) => p.studentEmail.toLowerCase() === studentEmail.trim().toLowerCase()
      ),
    [passes, studentEmail]
  );

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (profileIncomplete) {
      setMessage({
        type: 'err',
        text: 'Please complete your Roll Number in My Profile before registering.',
      });
      return;
    }

    const res = await issuePass({
      studentName,
      studentEmail,
      studentRollNo: rollNo,
      department: section ? `${department} (Sec ${section})` : department,
      workshopId,
    });

    if (!res.ok) {
      setMessage({ type: 'err', text: res.error || 'Registration failed.' });
      return;
    }
    setMessage({
      type: 'ok',
      text: `Pass ${res.pass?.passCode} issued! Present this QR code at the auditorium door.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            My Passes & Workshop Registration
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            View your active QR entry passes or claim a seat using your saved profile.
          </p>
        </div>

        <Link
          to="/profile"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <User className="h-3.5 w-3.5 text-[#1e2547]" />
          <span>
            {studentName} · {rollNo || 'Set Roll No'}
          </span>
          <span className="text-[#1d6fa3]">Edit Profile</span>
        </Link>
      </div>

      {profileIncomplete && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            Complete your profile (Phone & Roll No) once before claiming a workshop pass.
          </div>
          <Link
            to="/profile"
            className="rounded-full bg-[#1e2547] active:scale-[0.98] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#273059]"
          >
            Complete Profile →
          </Link>
        </div>
      )}

      {/* Simplified Registration Card — Workshop selection ONLY (uses Profile automatically) */}
      <form
        onSubmit={handleRegister}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#1e2547]" />
            <h2 className="text-sm font-bold text-slate-900">Register for a Workshop</h2>
          </div>
          <span className="text-xs text-slate-500">
            Using profile: <strong className="text-slate-800">{studentName}</strong> ({rollNo || '—'} ·{' '}
            {department}
            {section ? ` · Sec ${section}` : ''})
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            value={workshopId}
            onChange={(e) => setWorkshopId(e.target.value)}
            className="flex-1 rounded-full border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#1e2547]"
          >
            {workshops.map((w) => {
              const count = passes.filter(
                (p) => p.workshopId === w.id && p.status !== 'revoked'
              ).length;
              return (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.title} ({Math.max(0, w.capacity - count)} seats left)
                </option>
              );
            })}
          </select>

          <button
            type="submit"
            disabled={profileIncomplete}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#1e2547] active:scale-[0.98] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#273059] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Ticket className="h-3.5 w-3.5" /> Get My Pass
          </button>
        </div>

        {message && (
          <p
            className={`mt-3 text-xs font-semibold ${
              message.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {message.text}
          </p>
        )}
      </form>

      {/* My QR Passes Grid */}
      {myPasses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Ticket className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-900">
            No passes found for {studentEmail}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Select a workshop above to generate your first QR pass.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {myPasses.map((pass) => {
            const ws = workshops.find((w) => w.id === pass.workshopId);
            return (
              <div
                key={pass.id}
                className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="mb-3 flex w-full items-center justify-between">
                  <span className="rounded-md bg-[#1e2547] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                    {ws?.code || pass.workshopId}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      pass.status === 'checked_in'
                        ? 'bg-emerald-50 text-emerald-700'
                        : pass.status === 'revoked'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-[#f3f5fb] text-slate-900'
                    }`}
                  >
                    {pass.status === 'checked_in' && <CheckCircle2 className="h-3 w-3" />}
                    {pass.status === 'checked_in'
                      ? 'Checked In'
                      : pass.status === 'revoked'
                        ? 'Revoked'
                        : 'Ready at Gate'}
                  </span>
                </div>

                <QrCodeView
                  value={pass.qrToken}
                  size={170}
                  label={pass.passCode}
                  studentName={pass.studentName}
                  workshopTitle={ws?.title}
                  showActions
                />

                {ws && (
                  <div className="mt-4 w-full space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> {ws.room}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {new Date(ws.startTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
