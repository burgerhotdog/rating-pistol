import { describe, expect, it, vi } from 'vitest';
import { GI } from '@/data';
import { runRotation } from '@/workers/simulation/rotation';
import { runBestVariantDps, runVariantDps } from '@/workers/simulation/lab-tests/variantDps';

vi.mock('@/workers/simulation/rotation', () => ({
  runRotation: vi.fn((cache) => ({
    snapshots: [{ damage: 12000 }],
    energyRecord: {
      1: [
        { runtime: 10, cost: 80 },
        { runtime: 11, particleValue: cache.member[1].particleValue, energyRate: 1.2 },
      ],
    },
    durationSeconds: 20,
  })),
}));

describe('lab variant DPS', () => {
  it('uses the recorded duration and variant energy generation to penalize damage', () => {
    const cache = { gameId: GI, memberIds: [1], member: { 1: { particleValue: 40 } } };
    const equipMaps = { 1: { 'energyRecharge%': 0.2 } };

    expect(runVariantDps(cache, equipMaps, 1, {})).toBeCloseTo(360);
    expect(runVariantDps(cache, equipMaps, 1, { particleValue: 80 })).toBeCloseTo(600);
    expect(cache.member[1].particleValue).toBe(40);
    expect(runRotation).toHaveBeenLastCalledWith(
      expect.objectContaining({ member: { 1: { particleValue: 80 } } }),
      equipMaps,
      undefined,
      true,
    );
  });

  it('chooses the rotation order by penalized variant DPS', () => {
    vi.mocked(runRotation).mockImplementation((cache) => ({
      snapshots: [{ damage: 12000 }],
      energyRecord: {
        1: [
          { runtime: 10, cost: 80 },
          { runtime: 11, particleValue: cache.memberIds[1] === 2 ? 40 : 80, energyRate: 1.2 },
        ],
      },
      durationSeconds: 20,
    }));

    const cache = { gameId: GI, memberIds: [1, 2, 3], member: { 1: {} } };
    const equipMaps = { 1: { 'energyRecharge%': 0.2 } };

    expect(runBestVariantDps(cache, equipMaps, 1, {})).toBeCloseTo(600);
  });
});
