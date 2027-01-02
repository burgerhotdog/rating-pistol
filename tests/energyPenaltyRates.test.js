import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GI } from '@/data';
import { buildSkippable } from '@/utils';
import { createRunEquipMap } from '@/workers/simulation/calibrate/runEquipMap';
import { createEvaluateEquipMap } from '@/workers/simulation/equip-tests/evaluateEquipMap';
import { createGetPenaltyMult } from '@/workers/simulation/penalty/energyPenalty';
import { runRotation } from '@/workers/simulation/rotation';

vi.mock('@/workers/simulation/rotation', () => ({
  runRotation: vi.fn(),
}));

const gain = (value) => ({ type: 'mv', value, energyRate: 1 });
const cost = (value) => ({ type: 'cost', value });

const cache = {
  gameId: GI,
  memberIds: [1, 2],
  member: {
    1: { baseMap: {}, staticMap: {} },
    2: { baseMap: {}, staticMap: {} },
  },
};

const equipMaps = { 1: {}, 2: {} };

function rotation(totals, durationSeconds, energyRecord) {
  return {
    snapshots: (statMap) => [{
      damage: totals.damage * (1 + (statMap['atk%'] ?? 0)),
      healing: totals.healing,
      shield: totals.shield,
    }],
    durationSeconds,
    energyRecord,
  };
}

describe('energy-adjusted rates', () => {
  beforeEach(() => {
    vi.mocked(runRotation).mockReset();
  });

  it('interpolates separate output rates using energy including flat energy', () => {
    const record = {
      1: [cost(100), gain(30), { type: 'flat', value: 10 }],
      2: [],
    };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 300, healing: 200, shield: 0 }, 10, record)
        : rotation({ damage: 800, healing: 1000, shield: 0 }, 10, record));

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: 1.5, 2: 0 });
    const rates = getRates();

    expect(rates.damage).toBeCloseTo(50);
    expect(rates.healing).toBeCloseTo(52);
    expect(rates.shield).toBe(0);
    expect(runRotation).toHaveBeenCalledTimes(2);
    expect(runRotation).toHaveBeenCalledWith(
      cache,
      equipMaps,
      { specId: 1, disableUlt: 1 },
    );

    const improved = getRates({ 'energyRecharge%': 2, 'atk%': 1 });
    expect(improved.damage).toBeCloseTo(160);
    expect(improved.healing).toBeCloseTo(100);
  });

  it('interpolates between thresholds above and below base ER, including longer intervals', () => {
    const record = { 1: [cost(100), gain(40)], 2: [] };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 300, healing: 0, shield: 0 }, 10, record)
        : rotation({ damage: 800, healing: 0, shield: 0 }, 10, record));

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: 1.5, 2: 0 });

    expect(getRates({ 'energyRecharge%': -1 / 6 }).damage).toBeCloseTo(140 / 3);
    expect(getRates().damage).toBeCloseTo(50);
    expect(getRates({ 'energyRecharge%': 0.25 }).damage).toBeCloseTo(55);
    expect(getRates({ 'energyRecharge%': 1.5 }).damage).toBeCloseTo(80);
  });

  it('uses the negative equip-ER threshold without clamping it to zero', () => {
    const record = { 1: [cost(60), gain(40)], 2: [] };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 300, healing: 0, shield: 0 }, 10, record)
        : rotation({ damage: 800, healing: 0, shield: 0 }, 10, record));

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: 0.5, 2: 0 });

    expect(getRates().damage).toBeCloseTo(190 / 3);
    expect(getRates({ 'energyRecharge%': 0.25 }).damage).toBeCloseTo(215 / 3);
    expect(getRates({ 'energyRecharge%': 0.5 }).damage).toBeCloseTo(80);
  });

  it('does not classify a beneficial ER substat as skippable between thresholds', () => {
    const record = { 1: [cost(100), gain(40)], 2: [] };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 300, healing: 0, shield: 0 }, 10, record)
        : rotation({ damage: 800, healing: 0, shield: 0 }, 10, record));
    const scoringCache = { ...cache, teamResonance: { stats: {} } };
    const evaluate = createEvaluateEquipMap(scoringCache, equipMaps, 1);
    const { score } = evaluate();

    expect(buildSkippable(GI, score, evaluate).substats.has('energyRecharge%')).toBe(false);
  });

  it('uses each rotation’s energy and duration when interpolating', () => {
    const fullRecord = { 1: [cost(100), gain(40), { type: 'flat', value: 10 }], 2: [] };
    const noUltRecord = { 1: [gain(20), { type: 'flat', value: 10 }], 2: [] };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 150, healing: 0, shield: 0 }, 5, noUltRecord)
        : rotation({ damage: 800, healing: 0, shield: 0 }, 10, fullRecord));

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: 1.25, 2: 0 });

    expect(getRates().damage).toBeCloseTo(55 + (3 / 11) * (190 / 3 - 55));
  });

  it('keeps the fixed-cycle result when energy does not scale with ER', () => {
    const record = { 1: [cost(100), { type: 'flat', value: 40 }], 2: [] };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 300, healing: 0, shield: 0 }, 10, record)
        : rotation({ damage: 800, healing: 0, shield: 0 }, 10, record));

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: Infinity, 2: 0 });
    expect(getRates().damage).toBeCloseTo(140 / 3);
    expect(getRates({ 'energyRecharge%': 1 }).damage).toBeCloseTo(140 / 3);
  });

  it('combines per-character effects using candidate-specific snapshots and durations', () => {
    const record = {
      1: [cost(100), gain(50)],
      2: [cost(100), gain(50)],
    };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) => {
      if (disableUlt === 1) return rotation({ damage: 400, healing: 0, shield: 0 }, 8, record);
      if (disableUlt === 2) return rotation({ damage: 600, healing: 0, shield: 0 }, 10, record);
      return rotation({ damage: 1000, healing: 0, shield: 0 }, 10, record);
    });

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: 1, 2: 1 });
    const rates = getRates({ 'atk%': 1 });

    const baseline = 200;
    const first = 2800 / 18;
    const second = 3200 / 20;
    expect(rates.damage).toBeCloseTo(first * second / baseline);
  });

  it('interpolates teammate energy without applying the evaluated character’s ER', () => {
    const record = { 1: [], 2: [cost(100), gain(40)] };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 2
        ? rotation({ damage: 500, healing: 0, shield: 0 }, 10, record)
        : rotation({ damage: 1000, healing: 0, shield: 0 }, 10, record));

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: 0, 2: 1.5 });

    expect(getRates().damage).toBeCloseTo(70);
    expect(getRates({ 'energyRecharge%': 1, 'atk%': 1 }).damage).toBeCloseTo(140);
  });

  it('handles impossible recharge and outputs absent from the full rotation', () => {
    const fullRecord = { 1: [cost(100)], 2: [] };
    const noUltRecord = { 1: [], 2: [] };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 300, healing: 50, shield: 0 }, 5, noUltRecord)
        : rotation({ damage: 800, healing: 0, shield: 0 }, 10, fullRecord));

    const getRates = createGetPenaltyMult(cache, equipMaps, 1, { 1: Infinity, 2: 0 });
    expect(getRates()).toEqual({ damage: 60, healing: 10, shield: 0 });
  });

  it('uses separately adjusted damage and healing rates for calibrated equipment scoring', () => {
    const record = {
      1: [cost(100), gain(30), { type: 'flat', value: 10 }],
      2: [],
    };
    vi.mocked(runRotation).mockImplementation((_, __, { disableUlt }) =>
      disableUlt === 1
        ? rotation({ damage: 300, healing: 200, shield: 0 }, 10, record)
        : rotation({ damage: 800, healing: 1000, shield: 0 }, 10, record));
    const scoringCache = { ...cache, teamResonance: { stats: {} } };
    const calibration = { reference: { damage: 80, healing: 100 }, damage: 1, healing: 1 };
    const calibrate = createRunEquipMap(scoringCache, equipMaps, 1, { 1: 2, 2: 0 }, calibration);
    const evaluate = createEvaluateEquipMap(scoringCache, equipMaps, 1, calibration);

    for (const result of [calibrate({}), evaluate({})]) {
      expect(result.rates.damage).toBeCloseTo(50);
      expect(result.rates.healing).toBeCloseTo(52);
      expect(result.score).toBeCloseTo(50 / 80 + 52 / 100);
      expect(result.totals).toEqual({ damage: 800, healing: 1000, shield: 0 });
    }
  });
});
