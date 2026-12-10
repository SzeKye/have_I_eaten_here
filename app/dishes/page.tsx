'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Search, Utensils, Wallet } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { Dish, Place, Visit } from '@/lib/types';
import { Stars } from '@/components/ui';
type DishRow = Dish & { place?: Place; photoUrl?: string };
export default function DishesPage() {
  const supabase = getSupabase()!;
  const [tab, setTab] = useState<'dishes' | 'stats'>('dishes');
  const [dishes, setDishes] = useState<DishRow[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'rating' | 'price'>('recent');
  const [reorderOnly, setReorderOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    async function load() {
      const [d, p, v] = await Promise.all([
        supabase.from('dishes').select('*').order('created_at', { ascending: false }),
        supabase.from('places').select('*'),
        supabase.from('visits').select('*'),
      ]);
      const allPlaces = (p.data ?? []) as Place[];
      const full = ((d.data ?? []) as Dish[]).map((row) => ({ ...row, place: allPlaces.find((x) => x.id === row.place_id) }));
      const signed = await Promise.all(full.map(async (row) => {
        if (!row.photo_path) return row;
        const { data } = await supabase.storage.from('dish-photos').createSignedUrl(row.photo_path, 3600);
        return { ...row, photoUrl: data?.signedUrl };
      }));
      setDishes(signed); setPlaces(allPlaces); setVisits((v.data ?? []) as Visit[]); setLoading(false);
    }
    load();
  }, [supabase]);
  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return dishes.filter((d) => (!reorderOnly || d.would_reorder) && (!q || d.name.toLowerCase().includes(q) || (d.place?.name ?? '').toLowerCase().includes(q) || (d.place?.area ?? '').toLowerCase().includes(q)))
      .sort((a,b) => sort === 'rating' ? (b.rating ?? 0) - (a.rating ?? 0) : sort === 'price' ? (a.price ?? Infinity) - (b.price ?? Infinity) : b.created_at.localeCompare(a.created_at));
  }, [dishes, query, reorderOnly, sort]);
  const totalSpent = visits.reduce((sum, v) => sum + Number(v.total_spent ?? 0), 0);
  const pricedVisits = visits.filter((v) => v.total_spent != null);
  const avgMeal = pricedVisits.length ? totalSpent / pricedVisits.length : 0;
  const topPlaces = places.map((place) => ({ place, count: visits.filter((v) => v.place_id === place.id).length })).filter((x) => x.count > 0).sort((a,b) => b.count-a.count).slice(0,5);
  const areaSpend = places.reduce<Record<string,number>>((acc, place) => {
    const area = place.area || 'Area not set';
    acc[area] = (acc[area] ?? 0) + visits.filter((v) => v.place_id === place.id).reduce((sum,v) => sum + Number(v.total_spent ?? 0), 0);
    return acc;
  }, {});
  const spendRows = Object.entries(areaSpend).filter((x) => x[1] > 0).sort((a,b) => b[1]-a[1]);
  const maxSpend = Math.max(1, ...spendRows.map((x) => x[1]));
  return <div>
    <div className="mb-7"><p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-olive">Your taste, in notes</p><h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Dishes &amp; stats</h1><p className="mt-2 text-sm text-muted">The little details make the next meal even better.</p></div>
    <div className="mb-6 flex w-fit rounded-full border border-line bg-white p-1"><button onClick={() => setTab('dishes')} className={'rounded-full px-5 py-2.5 text-sm font-semibold ' + (tab === 'dishes' ? 'bg-ink text-white' : 'text-muted')}>All Dishes</button><button onClick={() => setTab('stats')} className={'rounded-full px-5 py-2.5 text-sm font-semibold ' + (tab === 'stats' ? 'bg-ink text-white' : 'text-muted')}>Stats</button></div>
    {tab === 'dishes' ? <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /><input value={query} onChange={(e) => setQuery(e.target.value)} className="h-12 w-full rounded-2xl border border-line bg-white pl-10 pr-4 text-sm outline-none focus:border-olive" placeholder="Find a dish or restaurant…" /></div><select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-12 rounded-2xl border border-line bg-white px-4 text-sm outline-none"><option value="recent">Most Recent</option><option value="rating">Highest Rated</option><option value="price">Lowest Price</option></select></div>
      <button onClick={() => setReorderOnly(!reorderOnly)} className={'mb-5 rounded-full border px-4 py-2 text-xs font-semibold ' + (reorderOnly ? 'border-olive bg-[#edf0e7] text-olive' : 'border-line bg-white text-muted')}>{reorderOnly ? '✓ ' : ''}Reorder Only</button>
      {loading ? <div className="grid min-h-48 place-items-center text-sm text-muted">Gathering dish notes…</div> : filtered.length ? <div className="grid gap-3 sm:grid-cols-2">{filtered.map((dish) => <article key={dish.id} className="flex gap-4 rounded-[22px] border border-line bg-white p-4">
        {dish.photoUrl ? <img src={dish.photoUrl} alt={dish.name} className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#f2f0e8]"><Utensils size={20} className="text-olive" /></div>}
        <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate font-serif text-xl">{dish.name}</h2><Link href={'/places/' + dish.place_id} className="mt-1 block truncate text-xs text-muted hover:text-olive">{dish.place?.name ?? 'Unknown place'}{dish.place?.area ? ' · ' + dish.place.area : ''}</Link></div><span className="shrink-0 text-xs text-muted">{dish.price != null ? '$' + Number(dish.price).toFixed(2) : ''}</span></div><div className="mt-2 flex items-center justify-between"><Stars value={dish.rating} size={12} /><span className={'rounded-full px-2.5 py-1 text-[10px] font-semibold ' + (dish.would_reorder ? 'bg-[#edf0e7] text-olive' : 'bg-[#f8e9e5] text-[#a85543]')}>{dish.would_reorder ? 'Order again' : 'Skip next time'}</span></div>{dish.notes && <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{dish.notes}</p>}</div>
      </article>)}</div> : <div className="rounded-[24px] border border-dashed border-line bg-white/60 px-5 py-12 text-center"><h2 className="font-serif text-2xl">{query ? 'No dishes found' : 'Your dish notebook is empty'}</h2><p className="mt-2 text-sm text-muted">Use the plus button to remember what you ordered.</p></div>}
    </> : <>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Places visited" value={String(places.filter((p) => p.status === 'visited').length)} icon={<span>⌖</span>} /><StatCard label="Dishes logged" value={String(dishes.length)} icon={<Utensils size={17} />} /><StatCard label="All-time spend" value={'$' + totalSpent.toFixed(0)} icon={<Wallet size={17} />} /><StatCard label="Average meal cost" value={avgMeal ? '$' + avgMeal.toFixed(0) : '—'} icon={<BarChart3 size={17} />} /></div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-[22px] border border-line bg-white p-5"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-olive">Your regulars</p><h2 className="mb-4 mt-1 font-serif text-2xl">Most visited</h2>{topPlaces.length ? <div className="space-y-3">{topPlaces.map(({place,count},i) => <Link href={'/places/' + place.id} key={place.id} className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-full bg-paper text-xs text-muted">{i+1}</span><span className="min-w-0 flex-1 truncate text-sm font-medium">{place.name}</span><span className="rounded-full bg-[#edf0e7] px-2.5 py-1 text-xs font-semibold text-olive">{count} {count === 1 ? 'visit' : 'visits'}</span></Link>)}</div> : <p className="py-4 text-sm text-muted">Your repeat stops will appear here.</p>}</section>
        <section className="rounded-[22px] border border-line bg-white p-5"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-olive">Where the treats happen</p><h2 className="mb-4 mt-1 font-serif text-2xl">Spend by area</h2>{spendRows.length ? <div className="space-y-4">{spendRows.map(([name,amount]) => <div key={name}><div className="mb-1.5 flex justify-between text-xs"><span className="font-medium">{name}</span><span className="text-muted">&#36;{amount.toFixed(2)}</span></div><div className="h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-olive" style={{ width: (amount/maxSpend*100) + '%' }} /></div></div>)}</div> : <p className="py-4 text-sm text-muted">Add visit totals to see your spending by area.</p>}</section>
      </div>
    </>}
  </div>;
}
function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return <div className="rounded-[20px] border border-line bg-white p-4"><span className="grid h-8 w-8 place-items-center rounded-xl bg-[#edf0e7] text-olive">{icon}</span><p className="mt-4 font-serif text-3xl tracking-tight">{value}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-[.12em] text-muted">{label}</p></div>;
}
