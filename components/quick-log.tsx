'use client';
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { Camera, Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { Place } from '@/lib/types';
import { Field, inputClass } from '@/components/ui';
type DishDraft = { name: string; price: string; rating: string; would_reorder: boolean; notes: string; photo: File | null };
const blankDish = (): DishDraft => ({ name: '', price: '', rating: '', would_reorder: true, notes: '', photo: null });
export function QuickLog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const supabase = getSupabase()!;
  const [places, setPlaces] = useState<Place[]>([]);
  const [placeId, setPlaceId] = useState('');
  const [search, setSearch] = useState('');
  const [createNew, setCreateNew] = useState(false);
  const [newPlace, setNewPlace] = useState({ name: '', area: '', cuisine: '', price_tier: '', status: 'visited' as 'visited' | 'wishlist' });
  const [visitedOn, setVisitedOn] = useState(new Date().toISOString().slice(0, 10));
  const [totalSpent, setTotalSpent] = useState('');
  const [visitRating, setVisitRating] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [dishes, setDishes] = useState<DishDraft[]>([blankDish()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { supabase.from('places').select('*').order('name').then(({ data }) => setPlaces((data ?? []) as Place[])); }, [supabase]);
  const matches = useMemo(() => places.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()) || (p.area ?? '').toLowerCase().includes(search.toLowerCase())).slice(0, 6), [places, search]);
  function updateDish(index: number, patch: Partial<DishDraft>) { setDishes((rows) => rows.map((row, i) => i === index ? { ...row, ...patch } : row)); }
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      let place = places.find((p) => p.id === placeId) ?? null;
      if (createNew) {
        if (!newPlace.name.trim()) throw new Error('Add a place name first.');
        const { data, error: placeError } = await supabase.from('places').insert({
          name: newPlace.name.trim(), area: newPlace.area.trim() || null, cuisine: newPlace.cuisine.trim() || null,
          price_tier: newPlace.price_tier ? Number(newPlace.price_tier) : null, status: newPlace.status,
        }).select().single();
        if (placeError) throw placeError;
        place = data as Place;
      }
      if (!place) throw new Error('Choose a place or create a new one.');
      if (createNew && newPlace.status === 'wishlist') { onSaved(); return; }
      const { data: visit, error: visitError } = await supabase.from('visits').insert({
        place_id: place.id, visited_on: visitedOn, total_spent: totalSpent ? Number(totalSpent) : null,
        rating: visitRating ? Number(visitRating) : null, notes: visitNotes.trim() || null,
      }).select().single();
      if (visitError) throw visitError;
      if (place.status === 'wishlist') {
        const { error: updateError } = await supabase.from('places').update({ status: 'visited' }).eq('id', place.id);
        if (updateError) throw updateError;
      }
      const rows = dishes.filter((d) => d.name.trim());
      for (const draft of rows) {
        let photoPath: string | null = null;
        if (draft.photo) {
          const safeName = draft.photo.name.replace(/[^a-zA-Z0-9._-]/g, '-');
          photoPath = place.user_id + '/' + crypto.randomUUID() + '-' + safeName;
          const { error: uploadError } = await supabase.storage.from('dish-photos').upload(photoPath, draft.photo, { upsert: false });
          if (uploadError) throw uploadError;
        }
        const { error: dishError } = await supabase.from('dishes').insert({
          place_id: place.id, visit_id: visit.id, name: draft.name.trim(),
          price: draft.price ? Number(draft.price) : null, rating: draft.rating ? Number(draft.rating) : null,
          would_reorder: draft.would_reorder, photo_path: photoPath, notes: draft.notes.trim() || null,
        });
        if (dishError) throw dishError;
      }
      onSaved();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this log.'); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="quick-log-heading" className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-paper px-5 pb-7 pt-4 shadow-2xl sm:rounded-[28px] sm:px-7">
      <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" />
      <div className="mb-5 flex items-start justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-olive">A quick memory</p><h2 id="quick-log-heading" className="mt-1 font-serif text-3xl">Log a meal</h2><p className="mt-1 text-xs text-muted">Keep it light. Add only what you remember.</p></div><button aria-label="Close" onClick={onClose} className="rounded-full border border-line p-2"><X size={17} /></button></div>
      <form onSubmit={save} className="space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-[.11em] text-muted">Place</span><button type="button" onClick={() => { setCreateNew(!createNew); setPlaceId(''); }} className="text-xs font-semibold text-olive">{createNew ? 'Choose existing' : '+ Create new place'}</button></div>
          {createNew ? <div className="space-y-3 rounded-2xl bg-white p-4">
            <Field label="Name"><input required className={inputClass} value={newPlace.name} onChange={(e) => setNewPlace({ ...newPlace, name: e.target.value })} placeholder="Restaurant or café" /></Field>
            <div className="grid grid-cols-2 gap-3"><Field label="Area"><input className={inputClass} value={newPlace.area} onChange={(e) => setNewPlace({ ...newPlace, area: e.target.value })} placeholder="Tiong Bahru" /></Field><Field label="Cuisine"><input className={inputClass} value={newPlace.cuisine} onChange={(e) => setNewPlace({ ...newPlace, cuisine: e.target.value })} placeholder="Thai" /></Field></div>
            <div className="grid grid-cols-2 gap-3"><Field label="Price tier"><select className={inputClass} value={newPlace.price_tier} onChange={(e) => setNewPlace({ ...newPlace, price_tier: e.target.value })}><option value="">Not set</option>{[1,2,3,4].map((n) => <option key={n} value={n}>{'$'.repeat(n)}</option>)}</select></Field><Field label="Status"><select className={inputClass} value={newPlace.status} onChange={(e) => setNewPlace({ ...newPlace, status: e.target.value as 'visited' | 'wishlist' })}><option value="visited">Visited</option><option value="wishlist">Wishlist</option></select></Field></div>
          </div> : <div><div className="relative"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input className={inputClass + ' pl-10'} value={placeId ? places.find((p) => p.id === placeId)?.name ?? search : search} onChange={(e) => { setSearch(e.target.value); setPlaceId(''); }} placeholder="Search your places…" /></div>{search && !placeId && <div className="mt-1 overflow-hidden rounded-xl border border-line bg-white">{matches.map((place) => <button key={place.id} type="button" onClick={() => { setPlaceId(place.id); setSearch(''); }} className="flex w-full items-center justify-between border-b border-line px-4 py-3 text-left text-sm last:border-0 hover:bg-paper"><span>{place.name}<span className="ml-2 text-xs text-muted">{place.area}</span></span><span className="text-[10px] uppercase text-muted">{place.status}</span></button>)}{!matches.length && <p className="px-4 py-3 text-xs text-muted">No matching places yet.</p>}</div>}</div>}
        </div>
        {!(createNew && newPlace.status === 'wishlist') && <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Date"><input type="date" className={inputClass} value={visitedOn} onChange={(e) => setVisitedOn(e.target.value)} /></Field>
            <Field label="Total spent"><input type="number" min="0" step="0.01" className={inputClass} value={totalSpent} onChange={(e) => setTotalSpent(e.target.value)} placeholder="$" /></Field>
            <Field label="Meal rating"><select className={inputClass} value={visitRating} onChange={(e) => setVisitRating(e.target.value)}><option value="">—</option>{[1,2,3,4,5].map((n) => <option key={n} value={n}>{n} ★</option>)}</select></Field>
            <Field label="Note"><input className={inputClass} value={visitNotes} onChange={(e) => setVisitNotes(e.target.value)} placeholder="Optional" /></Field>
          </div>
          <div className="space-y-3">{dishes.map((dish, i) => <div key={i} className="rounded-2xl border border-line bg-white p-4">
            <div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold text-ink">Dish {i + 1}</span>{dishes.length > 1 && <button type="button" onClick={() => setDishes(dishes.filter((_, n) => n !== i))} className="text-xs text-muted">Remove</button>}</div>
            <div className="grid grid-cols-2 gap-3"><Field label="Dish name"><input className={inputClass} value={dish.name} onChange={(e) => updateDish(i, { name: e.target.value })} placeholder="What did you order?" /></Field><Field label="Price"><input type="number" min="0" step="0.01" className={inputClass} value={dish.price} onChange={(e) => updateDish(i, { price: e.target.value })} placeholder="Optional" /></Field></div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <Field label="Rating"><select className={inputClass + ' min-w-28'} value={dish.rating} onChange={(e) => updateDish(i, { rating: e.target.value })}><option value="">No rating</option>{[1,2,3,4,5].map((n) => <option key={n} value={n}>{n} ★</option>)}</select></Field>
              <button type="button" onClick={() => updateDish(i, { would_reorder: !dish.would_reorder })} className={'mt-4 flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ' + (dish.would_reorder ? 'bg-[#edf0e7] text-olive' : 'bg-[#f8e9e5] text-[#a85543]')}><span className={'grid h-4 w-4 place-items-center rounded-full ' + (dish.would_reorder ? 'bg-olive text-white' : 'bg-white')}>{dish.would_reorder && <Check size={11} />}</span>{dish.would_reorder ? 'Would reorder' : 'Skip next time'}</button>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-3"><Field label="Note"><input className={inputClass} value={dish.notes} onChange={(e) => updateDish(i, { notes: e.target.value })} placeholder="Optional" /></Field><label className="cursor-pointer pt-5"><span className="flex items-center gap-1 rounded-lg border border-line px-3 py-3 text-xs text-muted"><Camera size={15} />{dish.photo ? 'Photo added' : 'Photo'}<input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => updateDish(i, { photo: e.target.files?.[0] ?? null })} /></span></label></div>
          </div>)}
          <button type="button" onClick={() => setDishes([...dishes, blankDish()])} className="flex items-center gap-1 text-xs font-semibold text-olive"><Plus size={15} />Add another dish</button></div>
        </>}
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-olive text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Saving…' : createNew && newPlace.status === 'wishlist' ? 'Save to wishlist' : 'Save meal'}<ChevronDown className="rotate-[-90deg]" size={16} /></button>
      </form>
    </section>
  </div>;
}
