import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Papa from 'papaparse';
import {
  Ban,
  CheckCircle2,
  Copy,
  Download,
  Plus,
  QrCode,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { usePassPoint } from '../lib/store';
import { DEPARTMENTS, type PassRecord } from '../types/passpoint';
import { QrCodeView } from '../components/QrCodeView';
import { SelectMenu } from '../components/SelectMenu';

const issueSchema = z.object({
  studentName: z.string().min(2, 'Enter student full name'),
  studentEmail: z.string().email('Enter a valid campus email'),
  studentRollNo: z.string().min(3, 'Enter roll number / ID'),
  department: z.string().min(2),
  workshopId: z.string().min(1, 'Select a workshop'),
});

type IssueFormValues = z.infer<typeof issueSchema>;

export const PassesPage: React.FC = () => {
  const {
    workshops,
    passes,
    issuePass,
    bulkImportPasses,
    revokePass,
    exportPassesCsv,
    user,
  } = usePassPoint();

  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [workshopFilter, setWorkshopFilter] = useState<string>('all');
  const [selectedPass, setSelectedPass] = useState<PassRecord | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IssueFormValues>({
    resolver: zodResolver(issueSchema),
    defaultValues: {
      department: DEPARTMENTS[0],
      workshopId: workshops[0]?.id || 'ws-ai',
    },
  });

  const onSubmit = async (values: IssueFormValues) => {
    setFeedback(null);
    const res = await issuePass(values);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not issue pass.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Pass ${res.pass?.passCode} issued for ${res.pass?.studentName}.`,
    });
    if (res.pass) setSelectedPass(res.pass);
    reset({
      studentName: '',
      studentEmail: '',
      studentRollNo: '',
      department: values.department,
      workshopId: values.workshopId,
    });
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = results.data
          .map((r) => ({
            studentName: r.student_name || r.name || '',
            studentEmail: r.student_email || r.email || '',
            studentRollNo: r.roll_no || r.student_roll_no || r.roll || '',
            department: r.department || DEPARTMENTS[0],
            workshopId: r.workshop_id || workshops[0]?.id || 'ws-ai',
          }))
          .filter((r) => r.studentName && r.studentEmail && r.studentRollNo);

        if (rows.length === 0) {
          setFeedback({
            type: 'err',
            text: 'No valid rows found. CSV headers: student_name, student_email, roll_no, department, workshop_id',
          });
          return;
        }
        const summary = await bulkImportPasses(rows);
        setFeedback({
          type: 'ok',
          text: `CSV import finished: ${summary.imported} issued, ${summary.skipped} skipped.`,
        });
      },
    });
    e.target.value = '';
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return passes.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (workshopFilter !== 'all' && p.workshopId !== workshopFilter) return false;
      if (!q) return true;
      return (
        p.studentName.toLowerCase().includes(q) ||
        p.studentEmail.toLowerCase().includes(q) ||
        p.passCode.toLowerCase().includes(q) ||
        p.studentRollNo.toLowerCase().includes(q)
      );
    });
  }, [passes, query, statusFilter, workshopFilter]);

  const copyCode = (pass: PassRecord) => {
    navigator.clipboard?.writeText(pass.passCode).catch(() => {});
    setCopiedId(pass.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          {isAdmin
            ? 'Issue student passes, manage registrations, and print or download QR codes.'
            : 'Look up registered attendees and open a pass at the door scanner.'}
        </p>

        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" /> Import CSV
            </button>
            <button
              type="button"
              onClick={exportPassesCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        )}
      </div>

      {/* Issue Pass Form — Admin ONLY (volunteers cannot spam or add arbitrary students) */}
      {isAdmin && (
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="mb-4 flex items-center gap-2">
          <Plus className="h-4 w-4 text-slate-900" />
          <h2 className="text-sm font-bold text-slate-900">Issue Single Event Pass</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Student Name <span className="text-rose-600">*</span>
            </label>
            <input
              {...register('studentName')}
              placeholder="e.g. Riya Verma"
              className="w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#273059]"
            />
            {errors.studentName && (
              <p className="mt-1 text-[11px] text-rose-600">{errors.studentName.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Campus Email <span className="text-rose-600">*</span>
            </label>
            <input
              {...register('studentEmail')}
              placeholder="riya@campus.edu"
              className="w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#273059]"
            />
            {errors.studentEmail && (
              <p className="mt-1 text-[11px] text-rose-600">{errors.studentEmail.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Roll No / ID <span className="text-rose-600">*</span>
            </label>
            <input
              {...register('studentRollNo')}
              placeholder="CS26101"
              className="w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm uppercase text-slate-900 outline-none focus:border-[#273059]"
            />
            {errors.studentRollNo && (
              <p className="mt-1 text-[11px] text-rose-600">{errors.studentRollNo.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Department <span className="text-rose-600">*</span>
            </label>
            <select
              {...register('department')}
              className="w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#273059]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Workshop <span className="text-rose-600">*</span>
            </label>
            <select
              {...register('workshopId')}
              className="w-full rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#273059]"
            >
              {workshops.map((w) => {
                const count = passes.filter(
                  (p) => p.workshopId === w.id && p.status !== 'revoked'
                ).length;
                return (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.title} ({count}/{w.capacity})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {feedback ? (
            <p
              className={`text-xs font-medium ${
                feedback.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {feedback.text}
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              Enforces 1 active pass per student email per workshop & respects workshop seat caps.
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-full bg-[#273059] active:scale-[0.98] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1e2547] disabled:opacity-60"
          >
            <QrCode className="h-4 w-4" />
            Generate Pass & QR
          </button>
        </div>
      </form>
      )}

      {/* Filters & Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, roll no, pass code..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#273059]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <SelectMenu
              value={workshopFilter}
              onChange={setWorkshopFilter}
              ariaLabel="Filter by workshop"
              align="right"
              className="w-36"
              options={[
                { value: 'all', label: 'All Workshops' },
                ...workshops.map((w) => ({ value: w.id, label: w.code, hint: w.title })),
              ]}
            />
            <SelectMenu
              value={statusFilter}
              onChange={setStatusFilter}
              ariaLabel="Filter by status"
              align="right"
              className="w-32"
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'issued', label: 'Issued' },
                { value: 'checked_in', label: 'Checked In' },
                { value: 'conflict', label: 'Conflict' },
                { value: 'revoked', label: 'Revoked' },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Pass Code</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Workshop</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((pass) => {
                const ws = workshops.find((w) => w.id === pass.workshopId);
                return (
                  <tr key={pass.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => copyCode(pass)}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-slate-900 hover:text-indigo-800"
                      >
                        {pass.passCode}
                        {copiedId === pass.id ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-slate-400" />
                        )}
                      </button>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-sm font-medium text-slate-900">{pass.studentName}</p>
                      <p className="text-xs text-slate-500">
                        {pass.studentRollNo} · {pass.studentEmail}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-xs font-semibold text-slate-900">{ws?.code}</p>
                      <p className="text-xs text-slate-500">{ws?.title}</p>
                    </td>
                    <td className="px-5 py-3">
                      <StatusChip status={pass.status} />
                      {pass.checkedInGate && (
                        <p className="mt-0.5 text-[10px] text-slate-400">{pass.checkedInGate}</p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPass(pass)}
                          className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                        >
                          View QR
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/check-in?code=${encodeURIComponent(pass.passCode)}`)}
                          className="rounded-full bg-[#273059] active:scale-[0.98] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1e2547]"
                        >
                          Scan
                        </button>
                        {pass.status === 'issued' && user.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => void revokePass(pass.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Revoke pass (Admin only)"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-400">
              No passes match your filter criteria.
            </div>
          )}
        </div>
      </div>

      {/* QR Pass Modal */}
      {selectedPass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedPass(null)}
              className="no-print absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 text-center">
              <span className="inline-flex rounded-full bg-[#273059] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                PassPoint Entry Pass
              </span>
            </div>

            <QrCodeView
              value={selectedPass.qrToken}
              size={200}
              label={selectedPass.passCode}
              studentName={`${selectedPass.studentName} (${selectedPass.studentRollNo})`}
              workshopTitle={workshops.find((w) => w.id === selectedPass.workshopId)?.title}
              showActions
            />

            <div className="no-print mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-[11px] text-slate-500">
              Verification ID:{' '}
              <span className="font-mono text-slate-800">
                {selectedPass.qrToken.slice(0, 14)}…
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatusChip: React.FC<{ status: PassRecord['status'] }> = ({ status }) => {
  const map: Record<PassRecord['status'], string> = {
    issued: 'bg-[#f3f5fb] text-slate-900 ring-[#e6eaf6]',
    checked_in: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    conflict: 'bg-amber-50 text-amber-800 ring-amber-200',
    revoked: 'bg-slate-200 text-slate-700 ring-slate-300',
  };
  const label: Record<PassRecord['status'], string> = {
    issued: 'Issued',
    checked_in: 'Checked In',
    conflict: 'Conflict',
    revoked: 'Revoked',
  };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${map[status]}`}>
      {label[status]}
    </span>
  );
};
