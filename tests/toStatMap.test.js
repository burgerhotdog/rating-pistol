import { describe, expect, it } from 'vitest';
import { GI, ZZZ } from '@/data';
import { getAttr, toStatMap, resolveSpecs } from '@/utils';

describe('toStatMap', () => {
  it('folds a ZZZ combat percent/flat buff into a flat bonus off the pre-combat value', () => {
    const buildMap = { baseAtk: 1000, 'atk%': 0.2 };
    const buffMap = { 'atk%': 0.1, atk: 50 };

    const statMap = toStatMap(ZZZ, buildMap, buffMap);

    // preCombat = 1000 * (1 + 0.2) = 1200
    // final = preCombat * (1 + 0.1) + 50 = 1320 + 50 = 1370
    expect(getAttr('atk', statMap)).toBeCloseTo(1370);
  });

  it('sums multiple dynamic combat percent sources additively before folding', () => {
    const buildMap = { baseAtk: 1000 };

    const statMap = toStatMap(ZZZ, buildMap, { 'atk%': 0.09 }, { 'atk%': 0.09 });

    // two 9% combat buffs add to 18% rather than compounding: 1000 * 1.18
    expect(getAttr('atk', statMap)).toBeCloseTo(1180);
  });

  it('leaves non-combat-eligible and non-ZZZ stats unaffected', () => {
    const buildMap = { baseAtk: 1000, 'critRate%': 0.05 };
    const buffMap = { 'critRate%': 0.1 };

    const zzzStatMap = toStatMap(ZZZ, buildMap, buffMap);
    expect(getAttr('critRate%', zzzStatMap)).toBeCloseTo(0.15);

    const giStatMap = toStatMap(GI, buildMap, { 'atk%': 0.1, atk: 50 });
    // GI has no pre-combat distinction: percents simply stack and multiply base
    expect(getAttr('atk', giStatMap)).toBeCloseTo(1000 * 1.1 + 50);
  });
});

describe('resolveSpecs preCombat flag', () => {
  it('reads from buildMap when preCombat is set, and from statMap otherwise', () => {
    const buildMap = { baseAtk: 1000 };
    const statMap = { baseAtk: 1000, atk: 500 };

    const specs = {
      initialAtkBonus: { attr: 'atk', step: 1, value: 1, preCombat: true },
      liveAtkBonus: { attr: 'atk', step: 1, value: 1 },
    };

    const resolved = resolveSpecs(specs, statMap, buildMap);

    expect(resolved.initialAtkBonus).toBeCloseTo(1000);
    expect(resolved.liveAtkBonus).toBeCloseTo(1500);
  });

  it('falls back to statMap when buildMap is omitted', () => {
    const statMap = { baseAtk: 1000, atk: 500 };

    const specs = {
      initialAtkBonus: { attr: 'atk', step: 1, value: 1, preCombat: true },
    };

    const resolved = resolveSpecs(specs, statMap);

    expect(resolved.initialAtkBonus).toBeCloseTo(1500);
  });
});
