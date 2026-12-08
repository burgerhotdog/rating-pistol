import { describe, expect, it } from 'vitest';
import { GI } from '@/data';
import { getTotals, initMember } from '@/utils';
import { buildCache } from '@/workers/simulation/cache';
import { createRunEquipMap } from '@/workers/simulation/calibrate/runEquipMap';
import { createEvaluateEquipMap } from '@/workers/simulation/equip-tests/evaluateEquipMap';
import { getEquipEnergyReqs, getPenaltyMult } from '@/workers/simulation/penalty';
import { runRotation } from '@/workers/simulation/rotation';
import { getRotationOrder } from '@/workers/simulation/rotation-order';

function createCache(duration = 2000) {
  const id = 10000002;
  const member = initMember(GI, id);
  const cache = buildCache({ gameId: GI, charId: id, team: [member] });
  const cachedMember = cache.member[id];
  const damageAction = cachedMember.rotation.find((action) => action.damage?.compressed);

  cachedMember.effects = {};
  cachedMember.staticEffects = {};
  cachedMember.staticMap = {};
  cachedMember.rotationInit = [{
    ...damageAction,
    duration: 2000,
    hitOffsets: [0],
    energyCost: 80,
    restoreEnergy: { targets: [id], flat: 15 },
    particles: { element: 'cryo', value: 5 },
  }];
  cachedMember.rotation = [{
    ...damageAction,
    duration,
    hitOffsets: [0],
    energyCost: 30,
    restoreEnergy: { targets: [id], flat: 10 },
    particles: { element: 'cryo', value: 2 },
  }];

  return { cache, id, equipMaps: { [id]: {} } };
}

describe('rotation phases', () => {
  it('carries warmup energy forward but records only the second cycle', () => {
    const { cache, id, equipMaps } = createCache();
    const result = runRotation(cache, equipMaps);

    expect(result.durationSeconds).toBe(2);
    expect(result.snapshots).toHaveLength(1);
    expect(result.snapshots[0].runtime).toBe(0);
    expect(result.energyRecord[id]).toEqual([
      { runtime: 0, cost: 30 },
      { runtime: 0, flat: 10 },
      { runtime: 1000, particleValue: 6, energyRate: expect.any(Number) },
    ]);
    expect(getEquipEnergyReqs(GI, result.energyRecord, equipMaps)[id]).toBeCloseTo(20 / 6 - 1);
  });

  it('completes recorded cycles longer than two minutes', () => {
    const { cache, id, equipMaps } = createCache(121000);
    const result = runRotation(cache, equipMaps, id, true);

    expect(result.durationSeconds).toBe(121);
    expect(result.snapshots({})).toHaveLength(1);
    expect(result.energyRecord[id]).toHaveLength(3);
  });

  it('uses the recorded duration consistently across scoring paths', () => {
    const { cache, id, equipMaps } = createCache();
    const result = runRotation(cache, equipMaps, undefined, true);
    const requirements = getEquipEnergyReqs(GI, result.energyRecord, equipMaps);
    const penalty = getPenaltyMult(GI, requirements, equipMaps);
    const expectedDps = getTotals(result.snapshots).damage * penalty / 2;
    const calibration = createRunEquipMap(cache, equipMaps, id, requirements, { damage: 1 });
    const evaluate = createEvaluateEquipMap(cache, equipMaps, id);

    expect(expectedDps).toBeGreaterThan(0);
    expect(getRotationOrder(cache, equipMaps).dps).toBeCloseTo(expectedDps);
    expect(calibration(equipMaps[id]).dps).toBeCloseTo(expectedDps);
    expect(evaluate(equipMaps[id]).dps).toBeCloseTo(expectedDps);
  });

  it('handles zero-valued cost and flat-energy records', () => {
    const records = {
      1: [
        { runtime: 0, cost: 0 },
        { runtime: 0, flat: 0 },
        { runtime: 0, cost: 30 },
        { runtime: 1000, particleValue: 6, energyRate: 1 },
      ],
    };

    expect(getEquipEnergyReqs(GI, records, { 1: {} })[1]).toBeCloseTo(4);
  });
});
