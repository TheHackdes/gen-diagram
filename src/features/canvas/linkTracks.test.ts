import { describe, expect, it } from 'vitest';
import { assignTracks, TRACK_GAP, type Run } from './linkTracks';

// vertical: true = link leaves top/bottom, its middle run is horizontal.
const run = (id: string, ax: number, ay: number, bx: number, by: number, vertical = true, shift = 0): Run => ({ id, vertical, ax, ay, bx, by, shift });

describe('link tracks', () => {
  it('a lone link keeps its own bend', () => {
    expect(assignTracks([run('a', 0, 0, 200, 200, true, 5)]).get('a')).toBe(5);
  });

  it('two overlapping middle runs are moved apart', () => {
    // Both runs are horizontal at y = 100 and share x in [100, 200].
    const t = assignTracks([run('a', 0, 0, 200, 200), run('b', 100, 0, 300, 200)]);
    expect(t.get('a')).toBe(0);
    expect(Math.abs(t.get('b')!)).toBeGreaterThanOrEqual(TRACK_GAP);
  });

  it('runs that do not share any span stay where they are', () => {
    const t = assignTracks([run('a', 0, 0, 100, 200), run('b', 300, 0, 400, 200)]);
    expect(t.get('a')).toBe(0);
    expect(t.get('b')).toBe(0);
  });

  it('a horizontal and a vertical run never conflict', () => {
    const t = assignTracks([run('a', 0, 0, 200, 200, true), run('b', 0, 0, 200, 200, false)]);
    expect(t.get('a')).toBe(0);
    expect(t.get('b')).toBe(0);
  });

  it('straight links (no middle run) are left alone and block nothing', () => {
    const t = assignTracks([run('a', 100, 0, 100, 200), run('b', 0, 0, 200, 200)]);
    expect(t.get('a')).toBe(0);
    expect(t.get('b')).toBe(0);
  });

  it('five stacked runs all get distinct tracks inside the gap between devices', () => {
    const runs = ['a', 'b', 'c', 'd', 'e'].map((id, i) => run(id, i * 10, 0, 400 + i * 10, 200));
    const t = assignTracks(runs);
    const ys = runs.map((r) => 100 + t.get(r.id)!);
    expect(new Set(ys).size).toBe(5);
    for (const y of ys) expect(y).toBeGreaterThanOrEqual(18);
    for (const y of ys) expect(y).toBeLessThanOrEqual(182);
  });

  it('is deterministic whatever the input order', () => {
    const runs = [run('a', 0, 0, 200, 200), run('b', 100, 0, 300, 200), run('c', 50, 0, 250, 200)];
    expect([...assignTracks(runs).entries()].sort()).toEqual([...assignTracks([...runs].reverse()).entries()].sort());
  });
});
