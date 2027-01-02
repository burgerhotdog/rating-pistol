import { describe, expect, it, vi } from 'vitest';
import { GI } from '@/data';
import { runRotation } from '@/workers/simulation/rotation';
import { runBestVariantDps, runVariantDps } from '@/workers/simulation/lab-tests/variantDps';

vi.mock('@/workers/simulation/rotation', () => ({
  runRotation: vi.fn((cache, _, { disableUlt }) => ({
    snapshots: () => [{ damage: disableUlt === 1 ? 6000 : 12000 }],
    energyRecord: Object.fromEntries(cache.memberIds.map((id) => [
      id,
      id === 1 ? [
        ...(disableUlt === 1 ? [] : [{ type: 'cost', value: 80 }]),
        { type: 'mv', value: cache.member[1].particleValue, energyRate: 1.2 },
      ] : [],
    ])),
    durationSeconds: 20,
  })),
}));

describe('lab variant DPS', () => {
  it('uses the recorded duration and variant energy generation to penalize damage', () => {
    const cache = { gameId: GI, memberIds: [1], member: { 1: { baseMap: {}, staticMap: {}, particleValue: 40 } } };
    const equipMaps = { 1: { 'energyRecharge%': 0.2 } };

    expect(runVariantDps(cache, equipMaps, 1, {})).toBeCloseTo(480);
    expect(runVariantDps(cache, equipMaps, 1, { particleValue: 80 })).toBeCloseTo(600);
    expect(cache.member[1].particleValue).toBe(40);
    expect(runRotation).toHaveBeenCalledWith(
      expect.objectContaining({ member: { 1: expect.objectContaining({ particleValue: 80 }) } }),
      equipMaps,
      { specId: 1 },
    );
  });

  it('chooses the rotation order by penalized variant DPS', () => {
    vi.mocked(runRotation).mockImplementation((cache, _, { disableUlt }) => ({
      snapshots: () => [{ damage: disableUlt === 1 ? 6000 : 12000 }],
      energyRecord: Object.fromEntries(cache.memberIds.map((id) => [
        id,
        id === 1 ? [
          ...(disableUlt === 1 ? [] : [{ type: 'cost', value: 80 }]),
          { type: 'mv', value: cache.memberIds[1] === 2 ? 40 : 80, energyRate: 1.2 },
        ] : [],
      ])),
      durationSeconds: 20,
    }));

    const cache = { gameId: GI, memberIds: [1, 2, 3], member: { 1: { baseMap: {}, staticMap: {} } } };
    const equipMaps = { 1: { 'energyRecharge%': 0.2 }, 2: {}, 3: {} };

    expect(runBestVariantDps(cache, equipMaps, 1, {})).toBeCloseTo(600);
  });
});
