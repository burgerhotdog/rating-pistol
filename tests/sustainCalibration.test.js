import { describe, expect, it } from 'vitest';
import { getSustainWeight } from '@/workers/simulation/calibrate/calibrate';

const score = (rates, calibration) => Object.entries(calibration)
  .filter(([part]) => part !== 'reference')
  .reduce((sum, [part, weight]) => sum + rates[part] / calibration.reference[part] * weight, 0);

describe('sustain calibration', () => {
  it.each([
    {
      name: 'Bennett',
      dps: { damage: 114.8, healing: 157.3 },
      sustain: { damage: 113.4, healing: 302.9 },
      preferred: 'sustain',
      captured: 0.573 / 2.029,
    },
    {
      name: 'Sigewinne',
      dps: { damage: 105.6, healing: 183.2 },
      sustain: { damage: 104.8, healing: 215.9 },
      preferred: 'damage',
      captured: 0.832 / 1.159,
    },
  ])('prefers the expected $name ceiling', ({ dps, sustain, preferred, captured }) => {
    const result = getSustainWeight({ damage: 100, healing: 100 }, dps, sustain, ['healing']);
    const damageScore = score(dps, result.calibration);
    const sustainScore = score(sustain, result.calibration);

    expect(result.captured.healing).toBeCloseTo(captured);
    expect(preferred === 'damage' ? damageScore : sustainScore)
      .toBeGreaterThan(preferred === 'damage' ? sustainScore : damageScore);
  });

  it('values additional healing when the damage cost is negligible or zero', () => {
    const baseline = { damage: 100, healing: 16 };
    const dps = { damage: 100, healing: 80 };

    for (const damage of [99.99, 100]) {
      const sustain = { damage, healing: 96 };
      const { calibration } = getSustainWeight(baseline, dps, sustain, ['healing']);

      expect(calibration.damage).toBe(1);
      expect(calibration.healing).toBeCloseTo(0.02);
      expect(score(sustain, calibration)).toBeGreaterThan(score(dps, calibration));
    }
  });

  it('handles zero baseline and damage-build output without non-finite scores', () => {
    const baseline = { damage: 0, healing: 0 };
    const dps = { damage: 0, healing: 0 };
    const sustain = { damage: 0, healing: 100 };
    const { calibration } = getSustainWeight(baseline, dps, sustain, ['healing']);

    expect(calibration.reference).toEqual({ damage: 1, healing: 100 });
    expect(calibration.healing).toBeCloseTo(0.1);
    expect(score(sustain, calibration)).toBeGreaterThan(score(dps, calibration));
    expect(Number.isFinite(score(sustain, calibration))).toBe(true);
  });

  it('disables sustain weighting at the 10% damage-loss cutoff', () => {
    const baseline = { damage: 100, healing: 100 };
    const dps = { damage: 100, healing: 100 };
    const sustain = { damage: 90, healing: 200 };
    const { calibration } = getSustainWeight(baseline, dps, sustain, ['healing']);

    expect(calibration.healing).toBe(0);
    expect(score(dps, calibration)).toBeGreaterThan(score(sustain, calibration));
  });

  it('weights healing and shields independently and ignores parts without a gain', () => {
    const baseline = { damage: 100, healing: 100, shield: 100 };
    const dps = { damage: 100, healing: 150, shield: 150 };
    const sustain = { damage: 99, healing: 200, shield: 140 };
    const { calibration, captured } = getSustainWeight(baseline, dps, sustain, ['healing', 'shield']);

    expect(captured.healing).toBeCloseTo(0.5);
    expect(calibration.healing).toBeCloseTo(0.05);
    expect(calibration.shield).toBe(0);
  });
});
