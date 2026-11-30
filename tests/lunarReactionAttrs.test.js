import { describe, expect, it } from 'vitest';
import { GI } from '@/data';
import { elevationReactionUsedAttrs } from '@/workers/simulation/rotation/formula';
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

  it('tracks elevation bonuses for elevated system reactions', () => {
    expect(elevationReactionUsedAttrs('lunarCharged', 'electro')).toContain('elevation%');
  });
});
