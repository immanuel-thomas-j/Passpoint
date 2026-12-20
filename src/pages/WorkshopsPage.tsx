import React, { useState } from 'react';
import { CalendarClock, MapPin, Plus, User } from 'lucide-react';
import { usePassPoint } from '../lib/store';

export const WorkshopsPage: React.FC = () => {
  const { workshops, passes, addWorkshop, updateWorkshopCapacity, user } = usePassPoint();
  const isAdmin = user.role === 'admin';
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('WS-05');
  const [speaker, setSpeaker] = useState('');
  const [room, setRoom] = useState('');
  const [capacity, setCapacity] = useState(100);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await addWorkshop({
      code: code.trim().toUpperCase(),
      title: title.trim(),
      speaker: speaker.trim() || 'Guest Speaker',
      room: room.trim() || 'Auditorium Annex',
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + 7200_000).toISOString(),
      capacity,
      description: 'Technical workshop session added via organizer desk.',
    });
    setTitle('');
    setSpeaker('');
    setRoom('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          {workshops.length} technical workshops totaling{' '}
          <strong className="text-slate-900">
            {workshops.reduce((s, w) => s + w.capacity, 0)} seats
          </strong>
          . Caps are enforced automatically at pass issuance.
        </p>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#273059] active:scale-[0.98] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1e2547]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Workshop
          </button>
        )}
      </div>

      {showAdd && isAdmin && (
        <form
          onSubmit={handleAdd}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-5"
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code * (WS-05)"
            className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            required
          />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Workshop Title *"
            className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            required
          />
          <input
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
            placeholder="Speaker (Optional)"
            className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
          />
          <input
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Room / Hall (Optional)"
            className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={10}
              max={1000}
              required
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-24 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            />
            <button
              type="submit"
              className="flex-1 rounded-full bg-[#273059] active:scale-[0.98] px-3 py-2 text-xs font-bold text-white hover:bg-[#1e2547]"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {workshops.map((w) => {
          const issued = passes.filter(
            (p) => p.workshopId === w.id && p.status !== 'revoked'
          ).length;
          const checkedIn = passes.filter(
            (p) => p.workshopId === w.id && (p.status === 'checked_in' || p.status === 'conflict')
          ).length;
          const pctIssued = Math.min(100, Math.round((issued / w.capacity) * 100));
          const pctChecked = Math.min(100, Math.round((checkedIn / w.capacity) * 100));

          return (
            <div
              key={w.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex rounded-md bg-[#273059] px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {w.code}
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-slate-900">{w.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">{w.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-slate-900">
                    {checkedIn}
                    <span className="text-sm font-medium text-slate-400">/{w.capacity}</span>
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">Checked In</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-[#273059]" /> {w.speaker}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#273059]" /> {w.room}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5 text-[#273059]" />
                  {new Date(w.startTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500">
                    <span>Passes Issued ({issued})</span>
                    <span>{pctIssued}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#273059] transition-all"
                      style={{ width: `${pctIssued}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500">
                    <span>Verified Entries ({checkedIn})</span>
                    <span>{pctChecked}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${pctChecked}%` }}
                    />
                  </div>
                </div>
              </div>

              {isAdmin && (
                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">Seat Cap:</span>
                  <input
                    type="number"
                    min={issued || 1}
                    value={w.capacity}
                    onChange={(e) => void updateWorkshopCapacity(w.id, Number(e.target.value))}
                    className="w-20 rounded-full border border-slate-200 bg-white px-2 py-1 text-center text-xs font-semibold text-slate-900"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
