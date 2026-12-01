import { cmpId } from '../../utils/misc';

/*
 * Keeps the middle runs of smooth-step links from sitting on top of each other.
 * A link leaving a device from its top/bottom ("vertical") has a horizontal
 * middle run at y = (ay+by)/2 + shift spanning x in [ax, bx]; a "horizontal"
 * link has a vertical middle run at x = (ax+bx)/2 + shift spanning [ay, by].
 * Runs of the same orientation closer than TRACK_GAP whose spans overlap are
 * moved to the nearest free track. Greedy, in link-id order (stable output).
 */

export interface Run {
  id: string;
  /** The link leaves its devices from top/bottom (middle run is horizontal). */
  vertical: boolean;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Bend offset already chosen (fan-out at the source). */
  shift: number;
}

export const TRACK_GAP = 10;
/** Must match `offset` given to getSmoothStepPath: the run never gets closer to a device. */
const MARGIN = 18;
/** Tracks tried on each side of the preferred one. */
const MAX_STEPS = 12;

interface Placed {
  c: number;
  lo: number;
  hi: number;
}

const bucketKey = (vertical: boolean, cell: number) => `${vertical ? 'h' : 'v'}${cell}`;

/** Total bend offset (`shift`) for every link. */
export function assignTracks(runs: Run[]): Map<string, number> {
  const out = new Map<string, number>();
  // Bucketed by orientation and coordinate: a conflict test only looks at 3 buckets.
  const buckets = new Map<string, Placed[]>();
  const conflicts = (vertical: boolean, c: number, lo: number, hi: number) => {
    const cell = Math.floor(c / TRACK_GAP);
    for (let d = -1; d <= 1; d++) {
      for (const p of buckets.get(bucketKey(vertical, cell + d)) ?? []) {
        if (Math.abs(p.c - c) < TRACK_GAP - 0.5 && p.lo < hi && lo < p.hi) return true;
      }
    }
    return false;
  };

  for (const r of [...runs].sort((p, q) => cmpId(p.id, q.id))) {
    const along = r.vertical ? [r.ax, r.bx] : [r.ay, r.by];
    const across = r.vertical ? [r.ay, r.by] : [r.ax, r.bx];
    const lo = Math.min(along[0], along[1]);
    const hi = Math.max(along[0], along[1]);
    const base = (across[0] + across[1]) / 2 + r.shift;
    // Straight link: no middle run to move, and nothing to collide with.
    if (hi - lo < 1) {
      out.set(r.id, r.shift);
      continue;
    }
    const min = Math.min(across[0], across[1]) + MARGIN;
    const max = Math.max(across[0], across[1]) - MARGIN;
    let chosen = base;
    for (let k = 0; k <= 2 * MAX_STEPS; k++) {
      const step = k === 0 ? 0 : (k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2) * TRACK_GAP;
      const c = base + step;
      if (k > 0 && (c < min || c > max)) continue;
      if (!conflicts(r.vertical, c, lo, hi)) {
        chosen = c;
        break;
      }
    }
    const key = bucketKey(r.vertical, Math.floor(chosen / TRACK_GAP));
    const placed = { c: chosen, lo, hi };
    const list = buckets.get(key);
    if (list) list.push(placed);
    else buckets.set(key, [placed]);
    out.set(r.id, chosen - base + r.shift);
  }
  return out;
}
