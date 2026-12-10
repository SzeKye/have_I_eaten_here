import { Star } from 'lucide-react';
export function Stars({ value, size = 14 }: { value: number | null; size?: number }) {
  if (value == null) return <span className="text-xs text-muted">Not rated</span>;
  return <span className="inline-flex items-center gap-1 text-sm font-semibold"><Star size={size} className="fill-[#d7a951] text-[#d7a951]" />{value.toFixed(1)}</span>;
}
export function PriceTier({ tier }: { tier: number | null }) {
  return tier ? <span className="text-xs font-medium tracking-[.12em] text-muted">{'$'.repeat(tier)}</span> : <span className="text-xs text-muted">Price not set</span>;
}
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[.11em] text-muted">{label}</span>{children}</label>;
}
export const inputClass = 'w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm outline-none transition focus:border-olive';
