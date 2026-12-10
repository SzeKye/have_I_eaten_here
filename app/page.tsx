'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDownUp, ArrowRight, MapPin, Search, Shuffle, SlidersHorizontal, Sparkles } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { Dish, Place, Visit } from '@/lib/types';
import { PriceTier, Stars } from '@/components/ui';

type PlaceCard = Place & { visits: Visit[]; dishes: Dish[]; average: number | null };
export default function PlacesPage() {
  const supabase = getSupabase()!;
  const router = useRouter();
  const [places, setPlaces] = useState<Place[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'visited' | 'wishlist'>('visited');
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [price, setPrice] = useState('');
  const [fourStars, setFourStars] = useState(false);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    const [p, v, d] = await Promise.all([
      supabase.from('places').select('*').order('created_at', { ascending: false }),
      supabase.from('visits').select('*'),
      supabase.from('dishes').select('*'),
    ]);
    if (p.error || v.error || d.error) setError((p.error ?? v.error ?? d.error)?.message ?? 'Could not load your places.');
    setPlaces((p.data ?? []) as Place[]); setVisits((v.data ?? []) as Visit[]); setDishes((d.data ?? []) as Dish[]);
    setLoading(false);
  }, [supabase]);
  useEffect(() => { load(); }, [load]);
  const cards = useMemo(() => places.map((place) => {
    const placeVisits = visits.filter((v) => v.place_id === place.id);
    const placeDishes = dishes.filter((d) => d.place_id === place.id);
    const ratings = placeVisits.map((v) => v.rating).filter((r): r is number => r != null);
    const average = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
    return { ...place, visits: placeVisits, dishes: placeDishes, average };
  }).filter((p) => {
    const search = query.trim().toLowerCase();
    const hasSearch = !search || p.name.toLowerCase().includes(search) || (p.area ?? '').toLowerCase().includes(search)
      || p.dishes.some((d) => d.name.toLowerCase().includes(search));
    return hasSearch && (!area || p.area === area) && (!cuisine || p.cuisine === cuisine)
      && (!price || String(p.price_tier) === price) && (!fourStars || tab === 'wishlist' || (p.average ?? 0) >= 4);
  }), [places, visits, dishes, tab, query, area, cuisine, price, fourStars]);
  const visibleCards = cards.filter((p) => p.status === tab);
  const areas = [...new Set(places.map((p) => p.area).filter((v): v is string => Boolean(v)))].sort();
  const cuisines = [...new Set(places.map((p) => p.cuisine).filter((v): v is string => Boolean(v)))].sort();
  const count = (status: string) => places.filter((p) => p.status === status).length;
  function pickRandom() {
    const eligible = cards.filter((p) => p.status === 'wishlist' || (p.average ?? 0) >= 4);
    if (!eligible.length) { setNotice('No matching 4+ star places or wishlist spots in these filters yet.'); return; }
    setNotice('');
    router.push('/places/' + eligible[Math.floor(Math.random() * eligible.length)].id);
  }
  return <div>
    <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-olive">Your personal guide</p><h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Places to remember</h1><p className="mt-2 text-sm text-muted">Every good meal starts somewhere.</p></div>
      <button onClick={pickRandom} className="flex h-11 items-center justify-center gap-2 self-start rounded-full border border-line bg-white px-4 text-sm font-semibold shadow-sm transition hover:border-olive sm:self-auto"><Shuffle size={16} className="text-olive" />Pick For Me<Sparkles size={14} className="text-[#d7a951]" /></button>
    </div>
    <div className="mb-5 flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search places, areas, or dishes…" className="h-12 w-full rounded-2xl border border-line bg-white pl-11 pr-4 text-sm outline-none focus:border-olive" /></div>
      <div className="flex rounded-2xl border border-line bg-white p-1">
        <button onClick={() => setTab('visited')} className={'flex-1 rounded-xl px-4 py-2 text-sm font-semibold ' + (tab === 'visited' ? 'bg-ink text-white' : 'text-muted')}>Visited <span className="ml-1 opacity-70">{count('visited')}</span></button>
        <button onClick={() => setTab('wishlist')} className={'flex-1 rounded-xl px-4 py-2 text-sm font-semibold ' + (tab === 'wishlist' ? 'bg-ink text-white' : 'text-muted')}>Wishlist <span className="ml-1 opacity-70">{count('wishlist')}</span></button>
      </div>
    </div>
    <div className="hide-scrollbar -mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0">
      <span className="flex shrink-0 items-center gap-1 px-1 text-xs font-semibold text-muted"><SlidersHorizontal size={14} />Filter</span>
      <select value={area} onChange={(e) => setArea(e.target.value)} className="h-9 shrink-0 rounded-full border border-line bg-white px-3 text-xs text-ink outline-none"><option value="">Area</option>{areas.map((v) => <option key={v}>{v}</option>)}</select>
      <select value={cuisine} onChange={(e) => setCuisine(e.target.value)} className="h-9 shrink-0 rounded-full border border-line bg-white px-3 text-xs text-ink outline-none"><option value="">Cuisine</option>{cuisines.map((v) => <option key={v}>{v}</option>)}</select>
      <select value={price} onChange={(e) => setPrice(e.target.value)} className="h-9 shrink-0 rounded-full border border-line bg-white px-3 text-xs text-ink outline-none"><option value="">Price tier</option>{[1,2,3,4].map((n) => <option key={n} value={n}>{'$'.repeat(n)}</option>)}</select>
      <button onClick={() => setFourStars(!fourStars)} className={'h-9 shrink-0 rounded-full border px-3 text-xs font-medium ' + (fourStars ? 'border-olive bg-[#edf0e7] text-olive' : 'border-line bg-white text-ink')}>★ 4+ Stars {fourStars && '✓'}</button>
      {(area || cuisine || price || fourStars) && <button onClick={() => { setArea(''); setCuisine(''); setPrice(''); setFourStars(false); }} className="h-9 shrink-0 px-2 text-xs text-muted underline">Clear</button>}
    </div>
    {notice && <p className="mb-4 rounded-xl bg-[#f4f0e6] px-4 py-3 text-sm text-ink">{notice}</p>}
    {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    {loading ? <div className="grid min-h-48 place-items-center text-sm text-muted">Gathering your places…</div> : visibleCards.length ? <div className="grid gap-3 sm:grid-cols-2">
      {visibleCards.map((place) => {
        const best = [...place.dishes].filter((d) => d.rating != null).sort((a,b) => (b.rating ?? 0) - (a.rating ?? 0))[0];
        const avoid = place.dishes.find((d) => !d.would_reorder);
        return <Link key={place.id} href={'/places/' + place.id} className="group rounded-[22px] border border-line bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#d5d8c9] hover:shadow-md">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate font-serif text-2xl tracking-tight group-hover:text-olive">{place.name}</h2><p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin size={13} />{place.area || 'Area not set'}{place.cuisine && <span className="ml-1">· {place.cuisine}</span>}</p></div><PriceTier tier={place.price_tier} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-xs text-muted"><Stars value={place.average} /><span>{place.visits.length} {place.visits.length === 1 ? 'visit' : 'visits'}</span>{place.visits.length > 0 && <span>Last {place.visits.map((v) => v.visited_on).sort().at(-1)}</span>}</div>
          <div className="mt-3 flex flex-wrap gap-2">{best && <span className="max-w-full truncate rounded-full bg-[#f4f0e6] px-3 py-1.5 text-[11px] font-medium text-[#806731]">Best: {best.name}</span>}{avoid && <span className="max-w-full truncate rounded-full bg-[#f8e9e5] px-3 py-1.5 text-[11px] font-medium text-[#a85543]">Avoid: {avoid.name}</span>}</div>
          <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-muted"><span>{place.cuisine || 'Add cuisine'}{place.status === 'wishlist' && <span className="ml-2 rounded-full bg-[#f3f1eb] px-2 py-1 font-medium">WISHLIST</span>}</span><ArrowRight size={15} className="transition group-hover:translate-x-1 group-hover:text-olive" /></div>
        </Link>;
      })}
    </div> : <div className="rounded-[24px] border border-dashed border-[#d9d7ce] bg-white/60 px-5 py-12 text-center"><span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#edf0e7] text-olive"><ArrowDownUp size={20} /></span><h2 className="font-serif text-2xl">{query || area || cuisine || price || fourStars ? 'Nothing matches just yet' : tab === 'visited' ? 'Your table is waiting' : 'Your next favorite is out there'}</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">{tab === 'visited' ? 'Tap the plus below to log your first meal and start building your own little guide.' : 'Save a place for another day with the quick log button.'}</p></div>}
  </div>;
}
