import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Mail, Phone, Save, User } from 'lucide-react';
import { usePassPoint } from '../lib/store';
import { DEPARTMENTS } from '../types/passpoint';

export const ProfilePage: React.FC = () => {
  const { user, updateProfile } = usePassPoint();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user.fullName || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [studentId, setStudentId] = useState(user.studentId || '');
  const [department, setDepartment] = useState(user.department || DEPARTMENTS[0]);
  const [section, setSection] = useState(user.section || 'A');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await updateProfile({
        fullName,
        phone,
        studentId,
        department,
        section,
      });
      setSavedMsg('Profile saved! Your details are now pre-filled for event passes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">My Profile</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Save your details once — they are automatically used when issuing or registering for passes.
          </p>
        </div>

        {user.role === 'student' && (
          <button
            type="button"
            onClick={() => navigate('/my-passes')}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Go to My Passes →
          </button>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1e2547] text-white">
            <User className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{fullName || user.fullName}</p>
            <p className="text-xs text-slate-500 capitalize">
              {user.role} · {user.email}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Full Name <span className="text-rose-600">*</span>
            </label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="e.g. Aarav Sharma"
              className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#1e2547]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Email ID</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                value={user.email}
                disabled
                className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3.5 text-sm text-slate-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Phone Number <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-sm text-slate-900 outline-none focus:border-[#1e2547]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {user.role === 'student' ? 'Roll Number / Student ID' : 'Staff / Volunteer ID'}{' '}
              <span className="text-rose-600">*</span>
            </label>
            <input
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              required
              placeholder="CS26001"
              className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm uppercase text-slate-900 outline-none focus:border-[#1e2547]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Department <span className="text-rose-600">*</span>
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              required
              className="w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1e2547]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Section <span className="text-[11px] font-normal text-slate-400">(Optional)</span>
            </label>
            <input
              value={section}
              onChange={(e) => setSection(e.target.value)}
              maxLength={8}
              placeholder="A"
              className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm uppercase text-slate-900 outline-none focus:border-[#1e2547]"
            />
          </div>
        </div>

        {savedMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {savedMsg}
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#1e2547] active:scale-[0.98] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#273059] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
