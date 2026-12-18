import { describe, expect, it, vi } from 'vitest';
import { getCeil } from '@/workers/simulation/calibrate/getCeil';

const GAME = 'test-game';

// 5 artifact slots, each with a single (zero-value) mainstat option so the
// mainstat combo search is a no-op and only substat allocation is exercised.
vi.mock('@/data', () => ({
  WW: 'wuthering-waves',
  MISC: { 'test-game': { energyAttr: 'energyRecharge%' } },
  MAINSTAT: {
    'test-game': [
      { hp: { value: 0 } },
      { hp: { value: 0 } },
      { hp: { value: 0 } },
      { hp: { value: 0 } },
      { hp: { value: 0 } },
    ],
  },
  // 'hp%' is worth far more per roll than the filler substats, so an
  // unconstrained search should pile every available roll onto it.
  SUBSTAT: {
    'test-game': {
      'hp%': { value: 10 },
      'atk%': { value: 1 },
      'def%': { value: 1 },
      'critRate%': { value: 1 },
    },
  },
}));

vi.mock('@/utils', () => ({
  buildEquipMap: (equips) => equips.reduce((map, equip) => {
    if (equip.mainstatValue) {
      map[equip.mainstatId] = (map[equip.mainstatId] ?? 0) + equip.mainstatValue;
    }
    return map;
  }, {}),
}));

vi.mock('@/workers/simulation/calibrate/skippable', () => ({
  buildSkippable: () => ({
    substats: new Set(),
    mainstats: { 0: new Set(), 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set() },
  }),
}));

// Score is just the sum of substat values, so the greedy search always
// prefers adding another 'hp%' roll over any filler substat.
const runEquipMap = (equipMap = {}) => ({
  score: Object.values(equipMap).reduce((sum, value) => sum + value, 0),
  hpPct: equipMap['hp%'] ?? 0,
});

describe('getCeil maxRollsPerStat', () => {
  it('stacks every available roll onto hp% when uncapped', () => {
    // 5 artifacts * 6 rolls each (1 initial + 5 upgrades) * value 10
    expect(getCeil(GAME, runEquipMap, 1, 0).hpPct).toBe(300);
  });

  it('limits hp% to maxRollsPerStat rolls per artifact when capped', () => {
    // 5 artifacts * 3 rolls each (1 initial + 2 upgrades) * value 10
    expect(getCeil(GAME, runEquipMap, 1, 0, 3).hpPct).toBe(150);
  });
});
