import type { PresaleOption } from "../../app/domain/presales";

/** Most copies of a version this buyer can still take: stock, then their per-person limit. */
export const maxFor = (o: PresaleOption) =>
  Math.max(0, Math.min(o.copies_left, o.max_per_buyer == null ? Infinity : o.max_per_buyer - o.bought));
