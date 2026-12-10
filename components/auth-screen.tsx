'use client';
import { FormEvent, useState } from 'react';
import { ArrowRight, LockKeyhole, Mail, UtensilsCrossed } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
export function AuthScreen({ configured }: { configured: boolean }) {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true); setMessage('');
    const result = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setBusy(false);
    setMessage(result.error?.message ?? (mode === 'up' ? 'Check your email to confirm your account.' : 'Welcome back.'));
  }
  return <main className="grid min-h-screen place-items-center px-5 py-10">
    <div className="w-full max-w-md">
      <div className="mb-8 text-center"><span className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-[20px] bg-[#e8eadf] text-olive"><UtensilsCrossed size={24} /></span><p className="mb-2 text-xs font-bold uppercase tracking-[.22em] text-olive">Your food diary</p><h1 className="font-serif text-4xl tracking-tight">Have I Eaten Here?</h1><p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-muted">A little notebook for the places you love, the dishes you remember, and the ones to skip.</p></div>
      <section className="rounded-[28px] border border-line bg-white p-6 shadow-sm sm:p-8">
        {!configured ? <><h2 className="text-lg font-semibold">Connect your Supabase project</h2><p className="mt-2 text-sm leading-6 text-muted">Add <code className="rounded bg-paper px-1">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="rounded bg-paper px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to your <code>.env.local</code>, then restart the app.</p><p className="mt-4 text-xs text-muted">Use the SQL migration in <code>supabase/migrations</code> to set up your database.</p></> : <>
          <div className="mb-6 flex rounded-full bg-paper p-1 text-sm"><button onClick={() => setMode('in')} className={'flex-1 rounded-full py-2.5 font-medium ' + (mode === 'in' ? 'bg-white shadow-sm' : 'text-muted')}>Log in</button><button onClick={() => setMode('up')} className={'flex-1 rounded-full py-2.5 font-medium ' + (mode === 'up' ? 'bg-white shadow-sm' : 'text-muted')}>Create account</button></div>
          <form onSubmit={submit} className="space-y-4"><label className="block"><span className="mb-2 block text-xs font-semibold text-muted">Email address</span><span className="flex items-center gap-3 rounded-xl border border-line px-3.5"><Mail size={17} className="text-muted" /><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-12 w-full bg-transparent text-sm outline-none" /></span></label><label className="block"><span className="mb-2 block text-xs font-semibold text-muted">Password</span><span className="flex items-center gap-3 rounded-xl border border-line px-3.5"><LockKeyhole size={17} className="text-muted" /><input type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" className="h-12 w-full bg-transparent text-sm outline-none" /></span></label><button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-olive text-sm font-semibold text-white disabled:opacity-60">{busy ? 'One moment…' : mode === 'in' ? 'Log in' : 'Create account'}<ArrowRight size={16} /></button></form>
          {message && <p className="mt-4 text-sm text-olive">{message}</p>}
        </>}
      </section><p className="mt-6 text-center text-xs text-muted">Private by default. Just for you.</p>
    </div>
  </main>;
}
