import { describe, expect, it } from 'vitest';
import { WW } from '@/data';
import { runFormula } from '@/workers/simulation/rotation/formula';
import { getUsedAttrs } from '@/workers/simulation/rotation/formula/solver';
import { resolveSnapshot } from '@/workers/simulation/rotation/snapshot/resolveSnapshot';

const trueDamageAction = {
  ownerId: 1,
  times: 2,
  damage: {
    true: true,
    type: 'resonanceSkill',
    element: 'glacio',
    compressed: {
      flat: 666,
      mvs: { atk: 10 },
      hitCount: 1,
    },
  },
};

describe('true damage', () => {
  it('returns only the fixed flat damage from multipliers', () => {
    const stats = {
      atk: 100000,
      'damageMv%': 100,
      damageFlat: 100000,
      'critRate%': 1,
      'critDmg%': 100,
      'dmgBonus%': 100,
      'dmgAmp%': 100,
      'defIgnore%': 1,
      'resIgnore%': 1,
      'vuln%': 100,
    };

    expect(runFormula(WW, 'damage', trueDamageAction, stats)).toBe(1332);
  });

  it('uses no combat stats for true damage', () => {
    expect(getUsedAttrs(WW, trueDamageAction, 'damage')).toEqual(new Set());
  });

  it('ignores post-formula damage scaling but retains hit splitting', () => {
    const snapshot = {
      unresolved: {
        memo: new Map(),
        part: 'damage',
        ownerId: 1,
        action: trueDamageAction,
        buffMap: {},
        buffSpecs: [],
        formula: (stats) => runFormula(WW, 'damage', trueDamageAction, stats),
        splitScale: 0.5,
        dew: 10,
        scale: 8,
        scaleFlat: 1000,
      },
    };
    const ctx = {
      cache: { gameId: WW },
      buildMaps: { 1: { atk: 100000, damageFlat: 100000 } },
    };

    resolveSnapshot(ctx, snapshot);

    expect(snapshot.damage).toBe(666);
  });
});
