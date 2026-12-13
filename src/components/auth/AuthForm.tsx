'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BellRing, Camera, CheckCircle2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function AuthForm({
  mode,
  supabaseConfigured,
}: {
  mode: 'login' | 'signup';
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDemoAccess() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'demo' }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Could not start demo session');
      }
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start demo');
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      if (supabaseConfigured) {
        const sb = createSupabaseBrowserClient();
        if (!sb) throw new Error('Supabase client unavailable');
        if (mode === 'signup') {
          const { error: signUpErr } = await sb.auth.signUp({
            email,
            password,
            options: { data: { display_name: displayName, timezone: tz } },
          });
          if (signUpErr) throw signUpErr;
        } else {
          const { error: signInErr } = await sb.auth.signInWithPassword({ email, password });
          if (signInErr) throw signInErr;
        }
      } else {
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: mode === 'signup' ? 'signup' : 'login',
            email,
            password,
            displayName,
            timezone: tz,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Authentication failed');
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto grid w-full max-w-4xl gap-8 lg:grid-cols-2 lg:items-center">
        {/* Left: Product value summary */}
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#2563EB]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Attendly Prototype</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#14213D] sm:text-4xl">
            Never forget to mark your college attendance again.
          </h1>
          <p className="text-sm leading-relaxed text-[#64748B] sm:text-base">
            Snap a photo of your weekly timetable, review the AI-extracted schedule, and get an automatic push notification right as each class ends to log Present, Absent, or Cancelled in one tap.
          </p>

          <ul className="space-y-3 text-sm text-[#14213D]">
            <li className="flex items-start gap-2.5">
              <Camera className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
              <span>AI timetable photo &amp; PDF extraction with editable review</span>
            </li>
            <li className="flex items-start gap-2.5">
              <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
              <span>Server-scheduled Web Push reminders with Present / Absent / Cancelled actions</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>Unit-accurate attendance analytics excluding cancelled classes</span>
            </li>
          </ul>
        </div>

        {/* Right: Auth card */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-semibold text-[#14213D]">
            {mode === 'login' ? 'Sign in to Attendly' : 'Create your student account'}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {supabaseConfigured
              ? 'Connected to Supabase Auth.'
              : 'Running in Local Prototype Mode — test instantly or create a local profile.'}
          </p>

          {!supabaseConfigured && (
            <div className="mt-5">
              <button
                type="button"
                disabled={loading}
                onClick={handleDemoAccess}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:opacity-50"
              >
                <span>Open Interactive Prototype (Demo Student)</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E2E8F0]" />
                <span className="text-xs text-[#64748B]">or use email</span>
                <div className="h-px flex-1 bg-[#E2E8F0]" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="displayName" className="block text-sm font-medium text-[#14213D]">
                  Full name
                </label>
                <input
                  id="displayName"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#14213D] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#14213D]">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#14213D] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#14213D]">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#14213D] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#14213D] px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#64748B]">
            {mode === 'login' ? (
              <>
                New to Attendly?{' '}
                <Link href="/signup" className="font-medium text-[#2563EB] hover:underline">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link href="/login" className="font-medium text-[#2563EB] hover:underline">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
