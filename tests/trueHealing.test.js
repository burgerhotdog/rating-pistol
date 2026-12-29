import { describe, expect, it } from 'vitest';
import { GI } from '@/data';
import { runHealingFormula } from '@/workers/simulation/rotation/formula/healingFormula';
import { getUsedAttrs } from '@/workers/simulation/rotation/formula/solver';
import { convertHealingToValue } from '@/workers/simulation/rotation/states/healthPools';

const healing = {
  compressed: { flat: 1000, mvs: {}, hitCount: 1 },
  targets: ['$onField'],
};

describe('true healing', () => {
  it('only applies healing bonus to normal healing', () => {
    const stats = { 'healingBonus%': 0.5 };

    expect(runHealingFormula({ healing }, stats)).toBe(1500);
    expect(runHealingFormula({ healing: { ...healing, true: true } }, stats)).toBe(1000);
  });

  it('does not apply healing received to true healing', () => {
    const ownerId = 1;
    const targetId = 2;
    const action = {
      ownerId,
      healing: { ...healing, true: true },
    };
    const ctx = {
      cache: { gameId: GI },
      buildMaps: {
        [ownerId]: {},
        [targetId]: { baseHp: 10000 },
      },
      getBuffMap: () => ({ buffMap: { 'healingReceived%': 0.5 } }),
    };
    const snapshot = {
      unresolved: {
        action,
        buffMap: { 'healingBonus%': 0.5 },
        formula: (stats) => runHealingFormula(action, stats),
      },
    };

    expect(convertHealingToValue(ctx, snapshot, targetId)).toEqual({
      healing: 1000,
      value: 0.1,
    });
  });

  it('does not mark healing bonus as used by true healing', () => {
    expect(getUsedAttrs(GI, { healing }, 'healing')).toContain('healingBonus%');
    expect(getUsedAttrs(GI, { healing: { ...healing, true: true } }, 'healing'))
      .not.toContain('healingBonus%');
  });
});
