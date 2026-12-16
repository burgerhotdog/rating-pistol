import { describe, expect, it, vi } from 'vitest';
import { WW } from '@/data';
import { getCeil } from '@/workers/simulation/calibrate/getCeil';

vi.mock('@/data', () => ({
  WW: 'wuthering-waves',
  MISC: { 'wuthering-waves': { energyAttr: 'energyRegen%' } },
  MAINSTAT: {
    'wuthering-waves': {
      1: { atk: { value: 0 } },
      3: { atk: { value: 0 } },
      4: { atk: { value: 0 } },
    },
  },
  SUBSTAT: { 'wuthering-waves': { 'energyRegen%': { value: 1 } } },
}));

vi.mock('@/utils', () => ({
  buildEquipMap: (equips) => equips.reduce((map, equip) => ({
    ...map,
    [equip.mainstatId]: (map[equip.mainstatId] ?? 0) + equip.mainstatValue,
  }), {}),
}));

vi.mock('@/workers/simulation/calibrate/skippable', () => ({
  buildSkippable: () => ({
    substats: new Set(),
    mainstats: { 1: new Set(), 3: new Set(), 4: new Set() },
  }),
}));

describe('ceiling ER search modes', () => {
  it('chooses the full-ER build when its score is better', () => {
    const evaluate = (equipMap) => {
      const er = equipMap['energyRegen%'] ?? 0;
      return { er, score: er >= 3 ? 100 : 10 };
    };

    expect(getCeil(WW, evaluate, 1, 3)).toEqual({ er: 3, score: 100 });
  });

  it('chooses the unconstrained build even when full ER is feasible', () => {
    const evaluate = (equipMap) => {
      const er = equipMap['energyRegen%'] ?? 0;
      return { er, score: 20 - er };
    };

    expect(getCeil(WW, evaluate, 1, 3)).toEqual({ er: 0, score: 20 });
  });

  it('does not force a best-effort ER allocation when full ER is infeasible', () => {
    const evaluate = (equipMap) => {
      const er = equipMap['energyRegen%'] ?? 0;
      return { er, score: 20 - er };
    };

    expect(getCeil(WW, evaluate, 1, Infinity)).toEqual({ er: 0, score: 20 });
  });
});
