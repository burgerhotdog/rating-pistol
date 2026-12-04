import { describe, expect, it } from 'vitest';
import { getParticleErRequirements } from '@/workers/simulation/penalty/getParticleErRequirements';
import { handleRestoreEnergy } from '@/workers/simulation/rotation/core/run-action/restoreEnergy';
import {
  advanceParticles,
  fireParticles,
  generateParticles,
} from '@/workers/simulation/rotation/mechanics/particles';

describe('particle-based ER requirements', () => {
  it('uses flat energy and base particle energy without applying preset thresholds', () => {
    const cache = {
      memberIds: [1, 2, 3, 4, 5, 6],
      member: {
        1: { energy: 80 },
        2: { energy: 60 },
        3: { energy: 60 },
        4: { energy: 60 },
        5: { energy: 60 },
        6: {},
      },
    };
    const bonusEnergy = {
      1: { particles: 30, flat: 20 },
      2: { particles: 100, flat: 0 },
      3: { particles: 0, flat: 60 },
      4: { particles: 0, flat: 10 },
      5: { particles: 10, flat: 70 },
      6: { particles: 5, flat: 0 },
    };

    expect(getParticleErRequirements(cache, bonusEnergy)).toEqual({
      1: 2,
      2: 1,
      3: 1,
      4: Infinity,
      5: 1,
    });
  });

  it('uses energy recorded by the particle and flat-energy handlers', () => {
    const ayaka = 10000002;
    const fischl = 10000031;
    const cache = {
      memberIds: [ayaka, fischl],
      member: {
        [ayaka]: { energy: 80 },
        [fischl]: { energy: 60 },
      },
    };
    const ctx = {
      cache,
      states: { particles: [], onFieldId: ayaka },
      bonusEnergy: {
        [ayaka]: { particles: 0, flat: 0 },
        [fischl]: { particles: 0, flat: 0 },
      },
      saveSnapshots: true,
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

    const requirements = getParticleErRequirements(cache, ctx.bonusEnergy);
    expect(requirements[ayaka]).toBeCloseTo(70 / 13.6);
    expect(requirements[fischl]).toBeCloseTo(60 / 9.2);
  });
});
