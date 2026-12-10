'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Edit3, MapPin, Save } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { Dish, Place, Visit } from '@/lib/types';
import { Field, inputClass, PriceTier, Stars } from '@/components/ui';

export default function PlaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const supabase = getSupabase()!;
  const [place, setPlace] = useState<Place | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: '', area: '', cuisine: '', price_tier: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    const [p, v, d] = await Promise.all([
      supabase.from('places').select('*').eq('id', id).maybeSingle(),
      supabase.from('visits').select('*').eq('place_id', id).order('visited_on', { ascending: false }),
      supabase.from('dishes').select('*').eq('place_id', id).order('created_at', { ascending: false }),
    ]);
    if (p.error || v.error || d.error) setError((p.error ?? v.error ?? d.error)?.message ?? 'Could not load place.');
    setPlace((p.data as Place | null) ?? null);
    setVisits((v.data ?? []) as Visit[]); setDishes((d.data ?? []) as Dish[]);
    if (p.data) setDraft({ name: p.data.name, area: p.data.area ?? '', cuisine: p.data.cuisine ?? '', price_tier: p.data.price_tier ? String(p.data.price_tier) : '' });
    setLoading(false);
  }, [supabase, id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let active = true;
    Promise.all(dishes.filter((d) => d.photo_path).map(async (d) => {
      const { data } = await supabase.storage.from('dish-photos').createSignedUrl(d.photo_path!, 3600);
      return [d.id, data?.signedUrl ?? ''] as const;
    })).then((pairs) => { if (active) setPhotos(Object.fromEntries(pairs.filter((p) => p[1]))); });
    return () => { active = false; };
  }, [dishes, supabase]);
  async function saveEdit(e: FormEvent) {
    e.preventDefault(); if (!place) return;
    setBusy(true); setError('');
    const { error: updateError } = await supabase.from('places').update({
      name: draft.name.trim(), area: draft.area.trim() || null, cuisine: draft.cuisine.trim() || null,
      price_tier: draft.price_tier ? Number(draft.price_tier) : null,
    }).eq('id', place.id);
    setBusy(false);
    if (updateError) setError(updateError.message); else { setEditing(false); load(); }
  }
  async function markVisited() {
    if (!place) return;
    setBusy(true); setError('');
    const { error: updateError } = await supabase.from('places').update({ status: 'visited' }).eq('id', place.id);
    if (updateError) { setBusy(false); setError(updateError.message); return; }
    const { error: visitError } = await supabase.from('visits').insert({ place_id: place.id });
    setBusy(false);
    if (visitError) setError(visitError.message); else load();
  }
  if (loading) return <div className="grid min-h-64 place-items-center text-sm text-muted">Opening place details…</div>;
  if (!place) return <div><Link href="/" className="flex items-center gap-2 text-sm text-muted"><ArrowLeft size={16} />Back to places</Link><p className="mt-8 font-serif text-3xl">Place not found</p>{error && <p className="mt-3 text-sm text-red-700">{error}</p>}</div>;
  const spendValues = visits.filter((v) => v.total_spent != null).map((v) => Number(v.total_spent));
  const totalSpent = spendValues.reduce((a, b) => a + b, 0);
  const avgSpend = spendValues.length ? totalSpent / spendValues.length : null;
  const ratings = visits.map((v) => v.rating).filter((r): r is number => r != null);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
  const dishSection = (title: string, rows: Dish[], skip = false) => <section className="mb-8">
    <div className="mb-3 flex items-baseline justify-between"><h2 className="font-serif text-2xl">{title}</h2><span className="text-xs text-muted">{rows.length} dishes</span></div>
    {rows.length ? <div className="grid gap-3 sm:grid-cols-2">{rows.map((dish) => <article key={dish.id} className={'flex gap-3 rounded-2xl border p-4 ' + (skip ? 'border-[#f0ddd7] bg-[#fff9f7]' : 'border-line bg-white')}>
      {photos[dish.id] ? <img src={photos[dish.id]} alt={dish.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" /> : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#f2f0e8] text-xl">🍽</div>}
      <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h3 className="truncate text-sm font-semibold">{dish.name}</h3><span className="shrink-0 text-xs text-muted">{dish.price != null ? '$' + Number(dish.price).toFixed(2) : ''}</span></div><div className="mt-1"><Stars value={dish.rating} size={12} /></div>{dish.notes && <p className="mt-2 text-xs leading-5 text-muted">{dish.notes}</p>}</div>
    </article>)}</div> : <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Nothing saved here yet.</p>}
  </section>;
  return <div>
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-ink"><ArrowLeft size={15} />All places</Link>
    {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    <section className="mb-8 rounded-[26px] border border-line bg-white p-5 sm:p-7">
      {editing ? <form onSubmit={saveEdit} className="space-y-4"><div className="flex items-center justify-between"><h1 className="font-serif text-3xl">Edit place</h1><button type="button" onClick={() => setEditing(false)} className="text-sm text-muted">Cancel</button></div><Field label="Name"><input required className={inputClass} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Area"><input className={inputClass} value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} /></Field><Field label="Cuisine"><input className={inputClass} value={draft.cuisine} onChange={(e) => setDraft({ ...draft, cuisine: e.target.value })} /></Field></div><Field label="Price tier"><select className={inputClass} value={draft.price_tier} onChange={(e) => setDraft({ ...draft, price_tier: e.target.value })}><option value="">Not set</option>{[1,2,3,4].map((n) => <option key={n} value={n}>{'$'.repeat(n)}</option>)}</select></Field><button disabled={busy} className="flex items-center gap-2 rounded-xl bg-olive px-4 py-3 text-sm font-semibold text-white"><Save size={15} />{busy ? 'Saving…' : 'Save changes'}</button></form> : <>
        <div className="flex items-start justify-between gap-4"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-olive">{place.status === 'wishlist' ? 'On your wishlist' : 'A place you know'}</p><h1 className="font-serif text-4xl tracking-tight sm:text-5xl">{place.name}</h1><div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">{place.area && <span className="flex items-center gap-1"><MapPin size={14} />{place.area}</span>}{place.cuisine && <span>{place.area ? '· ' : ''}{place.cuisine}</span>}<PriceTier tier={place.price_tier} /><span>·</span><Stars value={avgRating} /></div></div><button onClick={() => setEditing(true)} aria-label="Edit place" className="rounded-full border border-line p-3 text-muted hover:text-olive"><Edit3 size={16} /></button></div>
        {place.status === 'wishlist' && <button disabled={busy} onClick={markVisited} className="mt-5 w-full rounded-xl bg-olive px-4 py-3.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Mark Visited & Log Meal'}</button>}
      </>}
      <div className="mt-6 grid grid-cols-3 divide-x divide-line rounded-2xl bg-paper py-4 text-center"><div><p className="font-serif text-2xl">{visits.length}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.1em] text-muted">Total visits</p></div><div><p className="font-serif text-2xl">{avgSpend == null ? '—' : '$' + avgSpend.toFixed(0)}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.1em] text-muted">Avg spend</p></div><div><p className="font-serif text-2xl">{totalSpent ? '$' + totalSpent.toFixed(0) : '—'}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.1em] text-muted">Total spent</p></div></div>
    </section>
    {dishSection('Order Again', dishes.filter((d) => d.would_reorder))}
    {dishSection('Skip Next Time', dishes.filter((d) => !d.would_reorder), true)}
    <section className="mb-10">
      <div className="mb-3 flex items-baseline justify-between"><h2 className="font-serif text-2xl">Visit history</h2><span className="text-xs text-muted">{visits.length} meals</span></div>
      {visits.length ? <div className="relative ml-2 border-l border-line pl-5">{visits.map((v) => <article key={v.id} className="relative border-b border-line py-4 last:border-0"><span className="absolute -left-[25px] top-5 h-2.5 w-2.5 rounded-full border-2 border-paper bg-olive ring-1 ring-olive" /><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{new Date(v.visited_on + 'T12:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p><div className="flex items-center gap-3 text-xs text-muted">{v.total_spent != null && <span>&#36;{Number(v.total_spent).toFixed(2)}</span>}<Stars value={v.rating} size={12} /></div></div>{v.notes && <p className="mt-2 text-sm leading-5 text-muted">{v.notes}</p>}</article>)}</div> : <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">Your first visit will show up here.</p>}
    </section>
  </div>;
}
