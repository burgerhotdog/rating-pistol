import { describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { WW } from '@/data';
import { getTrialBuild } from '@/workers/simulation/calibrate/getCeil';

const TEST_GAME = 'test-game';

vi.mock('@/data', () => ({
  WW: 'wuthering-waves',
  MISC: {
    'test-game': {},
    'wuthering-waves': { energyAttr: 'energyRegen%' },
  },
  MAINSTAT: {
    'test-game': [
      { atk: { value: 10 } },
      { def: { value: 1 } },
    ],
    'wuthering-waves': {
      1: { atk: { value: 1 } },
      3: { atk: { value: 2 } },
      4: { atk: { value: 3 } },
    },
  },
  SUBSTAT: {
    'test-game': {
      atk: { value: 5 },
      critRate: { value: 3 },
    },
    'wuthering-waves': {
      critRate: { value: 2 },
      critDmg: { value: 3 },
    },
  },
}));

vi.mock('@/utils', () => ({
  buildEquipMap: (equips = []) => {
    const map = {};

    for (const equip of equips) {
      if (!equip) continue;

      if ('mainstatId' in equip && equip.mainstatValue) {
        map[equip.mainstatId] = (map[equip.mainstatId] ?? 0) + equip.mainstatValue;
      }

      if ('mainstatSubId' in equip && equip.mainstatSubValue) {
        map[equip.mainstatSubId] = (map[equip.mainstatSubId] ?? 0) + equip.mainstatSubValue;
      }

      for (const line of equip.substats ?? []) {
        if (line?.id && line.value) {
          map[line.id] = (map[line.id] ?? 0) + line.value;
        }
      }
    }

    return map;
  },
}));

vi.mock('@/workers/simulation/calibrate/skippable', () => ({
  buildSkippable: (gameId) => (
    gameId === 'wuthering-waves'
      ? { substats: new Set(), mainstats: { 1: new Set(), 3: new Set(), 4: new Set() } }
      : { substats: new Set(), mainstats: { 0: new Set(), 1: new Set() } }
  ),
}));

const flatScore = () => ({ score: 0 });

describe('getTrialBuild seeding', () => {
  it('seeds 2 rolls of every substat, capped by eligible slots that avoid a slot\'s own mainstat', () => {
    // Slot 0's mainstat is 'atk', so 'atk' can only be seeded onto slot 1 (1 roll).
    // 'critRate' matches no mainstat, so it gets both seeded rolls (one per slot).
    const equipMap = getTrialBuild(TEST_GAME, flatScore, 1);

    expect(equipMap).toEqual({
      atk: 10 + 5,      // slot 0 mainstat (10) + 1 seeded substat roll (5)
      def: 1,           // slot 1 mainstat only
      critRate: 3 + 3,  // 2 seeded rolls (one on each slot)
    });
  });

  it('seeds 1 roll of every substat for Wuthering Waves', () => {
    const equipMap = getTrialBuild(WW, flatScore, 1);

    expect(equipMap.critRate).toBe(2);
    expect(equipMap.critDmg).toBe(3);
  });
});
