export type Place = {
  id: string; user_id: string; name: string; area: string | null; cuisine: string | null;
  price_tier: number | null; status: 'wishlist' | 'visited'; reference_url: string | null;
  notes: string | null; created_at: string;
};
export type Visit = {
  id: string; user_id: string; place_id: string; visited_on: string; total_spent: number | null;
  rating: number | null; notes: string | null; created_at: string;
};
export type Dish = {
  id: string; user_id: string; place_id: string; visit_id: string | null; name: string;
  price: number | null; rating: number | null; would_reorder: boolean; photo_path: string | null;
  notes: string | null; created_at: string;
};
