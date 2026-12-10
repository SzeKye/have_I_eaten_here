'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, LogOut, Plus, UtensilsCrossed } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { AuthScreen } from '@/components/auth-screen';
import { QuickLog } from '@/components/quick-log';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const supabase = getSupabase();
  const [sessionReady, setSessionReady] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!supabase) { setSessionReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setUserEmail(data.session?.user.email ?? null); setSessionReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email ?? null); setSessionReady(true);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);
  if (!sessionReady) return <div className="grid min-h-screen place-items-center text-sm text-muted">Opening your notebook…</div>;
  if (!supabase) return <AuthScreen configured={false} />;
  if (!userEmail) return <AuthScreen configured />;
  const isDishes = pathname.startsWith('/dishes');
  const placeClass = 'flex min-w-20 flex-col items-center gap-1 text-[11px] font-semibold ' + (!isDishes ? 'text-olive' : 'text-muted');
  const dishesClass = 'flex min-w-20 flex-col items-center gap-1 text-[11px] font-semibold ' + (isDishes ? 'text-olive' : 'text-muted');
  return <div className="min-h-screen pb-24 md:pb-10">
    <header className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-6 md:px-8 md:pt-8">
      <Link href="/" className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#e8eadf] text-olive"><UtensilsCrossed size={19} /></span>
        <span><span className="block text-[11px] font-bold uppercase tracking-[.2em] text-olive">Your food diary</span><span className="font-serif text-xl tracking-tight">Have I Eaten Here?</span></span>
      </Link>
      <button aria-label="Sign out" onClick={() => supabase.auth.signOut()} className="rounded-full border border-line p-2.5 text-muted hover:text-ink"><LogOut size={16} /></button>
    </header>
    <main className="mx-auto max-w-5xl px-5 pb-10 pt-8 md:px-8 md:pt-12" key={pathname + '-' + refresh}>{children}</main>
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/80 bg-paper/95 px-5 pt-3 backdrop-blur md:inset-x-auto md:bottom-6 md:left-1/2 md:w-[400px] md:-translate-x-1/2 md:rounded-full md:border md:px-6 md:shadow-lg">
      <div className="mx-auto flex max-w-md items-center justify-between">
        <Link href="/" className={placeClass}><BookOpen size={18} strokeWidth={1.8} />Places</Link>
        <button onClick={() => setShowLog(true)} aria-label="Quick log a meal" className="-mt-8 grid h-14 w-14 place-items-center rounded-full bg-olive text-white shadow-lg shadow-olive/25 ring-4 ring-paper"><Plus size={25} /></button>
        <Link href="/dishes" className={dishesClass}><UtensilsCrossed size={18} strokeWidth={1.8} />Dishes &amp; Stats</Link>
      </div>
    </nav>
    {showLog && <QuickLog onClose={() => setShowLog(false)} onSaved={() => { setShowLog(false); setRefresh((v) => v + 1); }} />}
  </div>;
}
