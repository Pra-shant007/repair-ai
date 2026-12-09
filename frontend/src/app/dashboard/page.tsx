'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, errorMessage, type RepairSession, type User } from '@/utils/api';
import ScanRepair from '@/components/ScanRepair';
import { demoScenarios } from '@/utils/repairGuides';

type Stats = {
  repairsCompleted: number;
  activeRepairs: number;
  diagnosticsCount: number;
  history: Omit<RepairSession, 'steps' | 'deviceType'>[];
  diagnostics: { _id: string; deviceName: string; deviceType: string; createdAt: string }[];
};

const input = 'rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-white';

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [register, setRegister] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const profile = await api<{ user: User }>('/auth/profile', 'GET', undefined, controller.signal);
        if (controller.signal.aborted) return;
        setUser(profile.user);
        setStats(await api<Stats>('/repairs/stats', 'GET', undefined, controller.signal));
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) setUser(null);
        else setError(errorMessage(cause));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setError('');
    try {
      const { user } = await api<{ user: User }>('/auth/' + (register ? 'signup' : 'signin'), 'POST', payload);
      setUser(user);
      window.dispatchEvent(new Event('repair-auth-changed'));
      setStats(await api<Stats>('/repairs/stats'));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p role="status" className="text-gray-300">Loading dashboard…</p>;
  if (!user) return (
    <section className="glass-panel mx-auto max-w-md rounded-2xl p-6">
      <h1 className="text-2xl font-bold text-white">{register ? 'Create an account' : 'Sign in'}</h1>
      <p className="mt-2 text-sm text-gray-400">Access camera analysis, saved repairs, and your diagnostic history.</p>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
        {register && <label className="grid gap-1 text-sm">Full name<input className={input} name="fullName" autoComplete="name" maxLength={100} required /></label>}
        <label className="grid gap-1 text-sm">Email<input className={input} name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label className="grid gap-1 text-sm">Password<input className={input} name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} maxLength={72} required /></label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={submitting} className="rounded-xl bg-primary px-4 py-2 font-semibold text-black disabled:opacity-50">
          {submitting ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <button type="button" disabled={submitting} className="mt-4 text-sm text-primary hover:underline" onClick={() => { setRegister(!register); setError(''); }}>
        {register ? 'Already have an account? Sign in' : 'Create an account'}
      </button>
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-bold text-white">Repair dashboard</h1><p className="mt-1 text-sm text-gray-400">{user.fullName}</p></div>
        <Link href="/diagnose" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-black">New repair</Link>
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error} <button type="button" className="underline" onClick={() => window.location.reload()}>Retry</button></p>}
      {stats && (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            {([
              ['Completed repairs', stats.repairsCompleted],
              ['In-progress repairs', stats.activeRepairs],
              ['Camera identifications', stats.diagnosticsCount],
            ] as const).map(([label, count]) => (
              <div key={label} className="glass-panel flex flex-col-reverse rounded-xl p-4"><dt className="text-sm text-gray-400">{label}</dt><dd className="text-2xl font-bold text-white">{count}</dd></div>
            ))}
          </dl>
          <section className="glass-panel rounded-xl p-5">
            <h2 className="text-lg font-semibold text-white">Recent repairs</h2>
            {stats.history.length === 0 ? <p className="mt-3 text-sm text-gray-400">Start a repair from a scan or mark a manual checklist step complete to save your progress.</p> :
              <ul className="mt-2 divide-y divide-white/10">
                {stats.history.map(repair => (
                  <li key={repair._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div><p className="font-medium text-white">{repair.deviceName}</p><p className="text-sm text-gray-400">{repair.currentStep} of {repair.totalSteps} steps confirmed · {new Date(repair.updatedAt).toLocaleDateString()}</p></div>
                    {Object.hasOwn(demoScenarios, repair.scenarioId) && (
                      <Link className="text-sm text-primary hover:underline" href={`/diagnose?scenario=${encodeURIComponent(repair.scenarioId)}&repair=${repair._id}`}>
                        {repair.status === 'completed' ? 'View report' : 'Resume repair'}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>}
          </section>
          <section className="glass-panel rounded-xl p-5">
            <h2 className="text-lg font-semibold text-white">Recent camera identifications</h2>
            {stats.diagnostics.length === 0 ? <p className="mt-3 text-sm text-gray-400">Saved identifications from the repair workspace appear here.</p> :
              <ul className="mt-2 divide-y divide-white/10">
                {stats.diagnostics.map(item => (
                  <li key={item._id} className="py-3 text-sm">
                    <details>
                      <summary className="cursor-pointer text-primary">{item.deviceName} · {new Date(item.createdAt).toLocaleDateString()} · Choose repair</summary>
                      <div className="mt-3 max-w-md"><ScanRepair scan={item} /></div>
                    </details>
                  </li>
                ))}
              </ul>}
          </section>
        </>
      )}
    </div>
  );
}
