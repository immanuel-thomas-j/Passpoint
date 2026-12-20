import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  GraduationCap,
  KeyRound,
  Mail,
  ShieldCheck,
  UserCheck,
  Zap,
} from 'lucide-react';
import { usePassPoint } from '../lib/store';
import { supabase } from '../lib/supabase';
import type { UserRole } from '../types/passpoint';

const ROLE_DEST: Record<UserRole, string> = {
  admin: '/dashboard',
  volunteer: '/check-in',
  student: '/my-passes',
};

const ROLE_META: Record<
  UserRole,
  {
    label: string;
    demoEmail: string;
    demoName: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  admin: {
    label: 'Admin',
    demoEmail: 'organizer@campus.edu',
    demoName: 'Desk Organizer',
    desc: 'Admin dashboard, pass revocation, conflict resolution & backups.',
    icon: ShieldCheck,
  },
  volunteer: {
    label: 'Volunteer',
    demoEmail: 'volunteer@campus.edu',
    demoName: 'Gate Volunteer',
    desc: 'Door QR scanner, manual check-in & offline sync queue.',
    icon: UserCheck,
  },
  student: {
    label: 'Student',
    demoEmail: 'aarav.sharma@campus.edu',
    demoName: 'Aarav Sharma',
    desc: 'Register for workshops & access your personal QR passes.',
    icon: GraduationCap,
  },
};

export const LoginPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { signInDemo, isAuthenticated, user } = usePassPoint();

  const initialRoleParam = searchParams.get('role') as UserRole | null;
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    initialRoleParam && ['admin', 'volunteer', 'student'].includes(initialRoleParam)
      ? initialRoleParam
      : 'volunteer'
  );

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [studentId, setStudentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (initialRoleParam && ['admin', 'volunteer', 'student'].includes(initialRoleParam)) {
      setSelectedRole(initialRoleParam);
    }
  }, [initialRoleParam]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(ROLE_DEST[user.role], { replace: true });
    }
  }, [isAuthenticated, user.role, navigate]);

  const handleDemoLogin = () => {
    const meta = ROLE_META[selectedRole];
    signInDemo(meta.demoEmail, meta.demoName, selectedRole);
    navigate(ROLE_DEST[selectedRole], { replace: true });
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!email.trim() || !password.trim()) {
      setFeedback({ type: 'err', text: 'Please enter both Email ID and Password.' });
      return;
    }

    if (!supabase) {
      setFeedback({
        type: 'err',
        text: 'Email sign-in is unavailable offline. Use Demo Login above to continue.',
      });
      return;
    }

    setLoading(true);
    try {
      localStorage.setItem('passpoint_pending_role', selectedRole);
      if (mode === 'signup') {
        const { data: signUpData, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || email.split('@')[0],
              phone: phone.trim(),
              student_id: studentId.trim().toUpperCase(),
              role: selectedRole,
            },
          },
        });
        if (error) {
          setFeedback({ type: 'err', text: error.message });
        } else if (signUpData.session) {
          navigate('/profile', { replace: true });
        } else {
          setFeedback({
            type: 'ok',
            text: 'Account created! Check your inbox for verification, then sign in to complete your profile.',
          });
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setFeedback({ type: 'err', text: error.message });
        } else if (data.user) {
          navigate(ROLE_DEST[selectedRole], { replace: true });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!supabase || !email.trim()) {
      setFeedback({
        type: 'err',
        text: 'Enter your Email ID above first to request a password reset.',
      });
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    setFeedback(
      error
        ? { type: 'err', text: error.message }
        : { type: 'ok', text: 'Password reset link sent to your email.' }
    );
  };

  const meta = ROLE_META[selectedRole];
  const RoleIcon = meta.icon;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-md flex-col justify-center py-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f5fb] text-[#273059] ring-1 ring-[#e6eaf6]">
            <RoleIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Sign in to PassPoint
            </h1>
            <p className="text-xs text-slate-500">Select your role to continue</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-[#f8f9fc] p-1">
          {(['admin', 'volunteer', 'student'] as UserRole[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setSelectedRole(role)}
              className={`rounded-md py-1.5 text-xs font-semibold transition ${
                selectedRole === role
                  ? 'bg-[#273059] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {ROLE_META[role].label}
            </button>
          ))}
        </div>

        <p className="mt-2.5 text-xs text-slate-500">{meta.desc}</p>

        <button
          type="button"
          onClick={handleDemoLogin}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#273059] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1e2547]"
        >
          <Zap className="h-3.5 w-3.5" />
          Demo Login as {meta.label}
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Or Email & Password
          </span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-3">
          {mode === 'signup' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#273059]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Phone <span className="text-[11px] font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#273059]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Roll No <span className="text-[11px] font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="CS26001"
                  className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm uppercase text-slate-900 outline-none focus:border-[#273059]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Email ID <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-sm text-slate-900 outline-none focus:border-[#273059]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Password <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-sm text-slate-900 outline-none focus:border-[#273059]"
              />
            </div>
          </div>

          {feedback && (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-[#f3f5fb] hover:text-[#1e2547] disabled:opacity-50"
          >
            {loading
              ? 'Please wait…'
              : mode === 'signin'
                ? `Sign In as ${meta.label}`
                : `Create ${meta.label} Account`}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setFeedback(null);
            }}
            className="font-semibold text-[#273059] hover:underline"
          >
            {mode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
          </button>
          <button
            type="button"
            onClick={() => void handlePasswordReset()}
            className="hover:text-slate-900"
          >
            Forgot password?
          </button>
        </div>
      </div>
    </div>
  );
};
