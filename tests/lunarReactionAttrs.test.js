import { describe, expect, it } from 'vitest';
import { GI } from '@/data';
import { runLunarFormula } from '@/workers/simulation/rotation/formula/lunarFormula';
import { getUsedAttrs } from '@/workers/simulation/rotation/formula/solver';

describe('lunar reaction used attributes', () => {
  it.each(['lunarCharged', 'lunarBloom', 'lunarCrystallize'])(
    'tracks flat and elevation bonuses for %s actions',
    (type) => {
      const attrs = getUsedAttrs(GI, {
        damage: {
          type,
          element: 'electro',
          compressed: { mvs: { atk: 1 } },
        },
      }, 'damage');

      expect(attrs).toContain(`${type}Flat`);
      expect(attrs).not.toContain(`${type}Flat%`);
      expect(attrs).toContain('elevation%');
    },
  );

  it.each(['lunarCharged', 'lunarBloom', 'lunarCrystallize'])(
    'applies elevation to %s damage',
    (type) => {
      const action = {
        damage: { type, element: 'electro', compressed: { mvs: { atk: 1 }, hitCount: 1 } },
      };
      const stats = { baseAtk: 100 };
      const baseline = runLunarFormula(action, stats);

      expect(baseline).toBeGreaterThan(0);
      expect(runLunarFormula(action, { ...stats, 'elevation%': 0.5 })).toBeCloseTo(baseline * 1.5);
    },
  );
});
