import { describe, expect, it } from 'vitest';
import { bond, edge } from '../../test/helpers';
import { labelIndex, linkLabel } from './labels';

describe('link labels', () => {
  it('parallel links (no bond) are labelled independently', () => {
    const edges = [
      edge('a', 'vm', 'sw', { sourcePort: 'eth0', vlan: '10', mode: 'access' }),
      edge('b', 'vm', 'sw', { sourcePort: 'eth1', vlan: '20', mode: 'access' }),
    ];
    expect(linkLabel(edges[0], edges, [])).toBe('10 Gbps');
    expect(linkLabel(edges[1], edges, [])).toBe('10 Gbps');
    const index = labelIndex(edges, []);
    expect(index.get('a')).toEqual({ text: '10 Gbps', owner: true });
    expect(index.get('b')).toEqual({ text: '10 Gbps', owner: true });
  });

  it('a plain link next to a bond between the same devices keeps its own label', () => {
    const a = edge('a', 'srv', 'sw');
    const b = edge('b', 'srv', 'sw');
    const c = edge('c', 'srv', 'sw', { label: 'mgmt', speed: '1 Gbps' });
    const edges = [a, b, c];
    const bd = bond('b1', 'lacp', [a, b], 'bond0');
    expect(linkLabel(a, edges, [bd])).toBe('bond0 · LACP · 2×10 Gbps = 20 Gbps');
    expect(linkLabel(b, edges, [bd])).toBe('');
    expect(linkLabel(c, edges, [bd])).toBe('mgmt · 1 Gbps');
    const index = labelIndex(edges, [bd]);
    expect(index.get('a')?.owner).toBe(true);
    expect(index.get('b')?.owner).toBe(false);
    expect(index.get('c')).toEqual({ text: 'mgmt · 1 Gbps', owner: true });
  });

  it('a bond inside one bundle shows mode and total capacity', () => {
    const edges = [edge('a', 'srv', 'sw'), edge('b', 'srv', 'sw')];
    const b = { ...bond('b1', 'lacp', edges, 'bond0'), peerName: 'Po1' };
    expect(linkLabel(edges[0], edges, [b])).toBe('bond0 / Po1 · LACP · 2×10 Gbps = 20 Gbps');
  });

  it('a bond spread over two switches: summary on the first link, share on the others', () => {
    const edges = [edge('a', 'srv', 'sw1'), edge('b', 'srv', 'sw2')];
    const b = bond('b1', 'lacp', edges, 'bond0');
    expect(linkLabel(edges[0], edges, [b])).toBe('bond0 · LACP · 2×10 Gbps = 20 Gbps');
    // Tied to the first link by the bond mark at srv: no repeated label.
    expect(linkLabel(edges[1], edges, [b])).toBe('');
  });

  it('bond members without a shared device (A→B, C→D) carry the bond name', () => {
    const edges = [edge('a', 'A', 'B'), edge('b', 'C', 'D')];
    const b = { ...bond('b1', 'lacp', edges, 'Po20'), peerName: 'Po20' };
    expect(linkLabel(edges[0], edges, [b])).toBe('Po20 · LACP · 2×10 Gbps = 20 Gbps');
    expect(linkLabel(edges[1], edges, [b])).toBe('Po20 · 10 Gbps');
  });
});
