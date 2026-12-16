import { describe, expect, it } from 'vitest';
import { GI } from '@/data';
import { getEquipEnergyReqs } from '@/workers/simulation/penalty';
import { handleRestoreEnergy } from '@/workers/simulation/rotation/core/run-action/restoreEnergy';
import {
  advanceParticles,
  fireParticles,
  generateParticles,
} from '@/workers/simulation/rotation/mechanics/particles';

describe('particle-based ER requirements', () => {
  it('calculates equipment ER from recorded costs, flat energy and particles', () => {
    const energyRecord = {
      1: [{ type: 'cost', value: 80 }, { type: 'flat', value: 20 }, { type: 'mv', value: 30, energyRate: 1 }],
      2: [{ type: 'cost', value: 60 }, { type: 'mv', value: 100, energyRate: 1 }],
      3: [{ type: 'cost', value: 60 }, { type: 'flat', value: 60 }],
      4: [{ type: 'cost', value: 60 }, { type: 'flat', value: 10 }],
      5: [{ type: 'cost', value: 60 }, { type: 'flat', value: 70 }, { type: 'mv', value: 10, energyRate: 1 }],
    };
    const equipMaps = Object.fromEntries(Object.keys(energyRecord).map((id) => [id, {}]));

    expect(getEquipEnergyReqs(GI, energyRecord, equipMaps)).toEqual({
      1: 1,
      2: 0,
      3: 0,
      4: Infinity,
      5: 0,
    });
  });

  it('uses energy recorded by the particle and flat-energy handlers', () => {
    const ayaka = 10000002;
    const fischl = 10000031;
    const cache = {
      gameId: GI,
      memberIds: [ayaka, fischl],
      member: {
        [ayaka]: { energy: 80 },
        [fischl]: { energy: 60 },
      },
    };
    const ctx = {
      cache,
      states: { particles: [], onFieldId: ayaka, runtime: 0, energy: { [ayaka]: 0, [fischl]: 0 } },
      saveSnapshots: true,
      energyRecord: { [ayaka]: [], [fischl]: [] },
      buildMaps: {
        [ayaka]: { 'energyRecharge%': 1 },
        [fischl]: { 'energyRecharge%': 1 },
      },
      getBuffMap: () => ({ buffMap: {} }),
      runEffects: () => {},
    };

    generateParticles(ctx, { particles: { element: 'cryo', value: 4 } });
    advanceParticles(ctx, 1000);
    fireParticles(ctx);
    ctx.states.onFieldId = fischl;
    generateParticles(ctx, { particles: { element: 'electro', value: 2 } });
    advanceParticles(ctx, 1000);
    fireParticles(ctx);
    handleRestoreEnergy(ctx, { restoreEnergy: { targets: [ayaka], flat: 10 } });

    ctx.energyRecord[ayaka].push({ type: 'cost', value: 80 });
    ctx.energyRecord[fischl].push({ type: 'cost', value: 60 });
    const requirements = getEquipEnergyReqs(GI, ctx.energyRecord, { [ayaka]: {}, [fischl]: {} });

    expect(requirements[ayaka]).toBeCloseTo(70 / 13.6 - 1);
    expect(requirements[fischl]).toBeCloseTo(60 / 9.2 - 1);
  });
});
