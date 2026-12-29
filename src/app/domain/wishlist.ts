/**
 * Wishlist ("Favoritos"): records a user saved for later. Mirrors
 * apiApp/views/wishlist.py — every call acts on the logged-in user's own list.
 */
import type { Record } from "./album";

export type WishlistItem = {
  id: number;
  record: Record;
  added_at: string;
  /** Everyone with this record in favorites right now, this user included. */
  favorites_count?: number;
};

/** GET /wishlist/ — newest first. */
export type Wishlist = {
  count: number;
  items: WishlistItem[];
};

/** GET /wishlist/all/ (admin): every saved record, most wanted first, and each customer's list. */
export type AdminWishlists = {
  records: Record[];
  people: { id: number; name: string; email: string; items: { record: number; added_at: string }[] }[];
};

export interface WishlistRepository {
  /** Admin: everyone's lists. */
  all(): Promise<AdminWishlists>;
  get(): Promise<Wishlist>;
  /** Just the saved record ids (every card's heart state). */
  ids(): Promise<number[]>;
  add(recordId: number | string): Promise<void>;
  /** Idempotent: removing a record that isn't saved succeeds. */
  remove(recordId: number | string): Promise<void>;
}
