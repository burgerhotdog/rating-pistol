import { describe, expect, it } from 'vitest';
import { GI } from '@/data';
import { initMember } from '@/utils';
import { buildCache } from '@/workers/simulation/cache';
import { createRunEquipMap } from '@/workers/simulation/calibrate/runEquipMap';
import { createEvaluateEquipMap } from '@/workers/simulation/equip-tests/evaluateEquipMap';
import { getEquipEnergyReqs, createGetPenaltyMult } from '@/workers/simulation/penalty';
import { runRotation } from '@/workers/simulation/rotation';
import { runFilter } from '@/workers/simulation/rotation/core/filter';
import { runAction } from '@/workers/simulation/rotation/core/run-action/runAction';
import { initStates } from '@/workers/simulation/rotation/states';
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
    restoreEnergy: { flat: 15 },
    particles: { element: 'cryo', value: 5 },
  }];
  cachedMember.rotation = [{
    ...damageAction,
    duration,
    hitOffsets: [0],
    energyCost: 30,
    restoreEnergy: { flat: 10 },
    particles: { element: 'cryo', value: 2 },
  }];

  return { cache, id, equipMaps: { [id]: {} } };
}

describe('rotation phases', () => {
  it('carries warmup energy forward but records only the final cycle', () => {
    const { cache, id, equipMaps } = createCache();
    const result = runRotation(cache, equipMaps);

    expect(result.durationSeconds).toBe(2);
    expect(result.snapshots).toHaveLength(1);
    expect(result.snapshots[0].runtime).toBe(0);
    expect(result.energyRecord[id]).toEqual([
      { runtime: 0, type: 'cost', value: 30 },
      { runtime: 0, type: 'flat', value: 10 },
      { runtime: 1000, type: 'mv', value: 6, energyRate: expect.any(Number) },
    ]);
    expect(getEquipEnergyReqs(GI, result.energyRecord, equipMaps)[id]).toBeCloseTo(20 / 6 - 1);
  });

  describe('Lohen damage filters', () => {
    const lohenId = 10000129;
    const attackerId = 10000002;

    function makeFilterFixture({ specId, saveSnapshots = false, buffSpecs = [] } = {}) {
      const ctx = {
        cache: { gameId: GI, memberIds: [lohenId, attackerId] },
        states: initStates(GI, [lohenId, attackerId]),
        buildMaps: {
          [lohenId]: { baseAtk: 100 },
          [attackerId]: { baseAtk: 1000 },
        },
        specId,
        saveSnapshots,
        snapshots: [],
        getBuffMap: ({ memberId, ignoreSpecs }) => ({
          buffMap: {},
          buffSpecs: memberId === attackerId && !ignoreSpecs ? buffSpecs : [],
        }),
      };
      ctx.states.onFieldId = attackerId;
      ctx.runFilter = (filter, effOwnerId, event, fieldId) => runFilter(ctx, filter, effOwnerId, event, fieldId);;
      ctx.hits = [];
      ctx.runEffects = (when, event) => {
        if (when === 'hit') ctx.hits.push(event);
      };
      return ctx;
    }

    function hit(ctx, flat, hitOffsets = [0]) {
      runAction(ctx, {
        ownerId: attackerId,
        hitOffsets,
        damage: {
          element: 'physical',
          type: 'normalAttack',
          compressed: { flat, mvs: {}, hitCount: 1 },
        },
      });
      return ctx.hits;
    }

    function matches(ctx, special, event) {
      return ctx.runFilter({ special }, lohenId, event, attackerId);
    }

    it.each([
      [1999, false, false],
      [2000, true, false],
      [5999, true, false],
      [6000, true, true],
    ])('checks per-hit damage at both thresholds during warmup (flat %i)', (flat, ten, thirty) => {
      const ctx = makeFilterFixture();
      ctx.buildMaps[lohenId].baseAtk = 45;
      const [event] = hit(ctx, flat, [0, 0]);

      expect(matches(ctx, 'lohen_willToWin10', event)).toBe(ten);
      expect(matches(ctx, 'lohen_willToWin30', event)).toBe(thirty);
      expect(ctx.snapshots).toHaveLength(0);
    });

    it('resolves spec buffs and reaction scaling using the current build', () => {
      const ctx = makeFilterFixture({
        specId: lohenId,
        saveSnapshots: true,
        buffSpecs: [{
          specs: { damageFlat: { attr: 'atk', step: 1, value: 10 } },
          buffMult: 1,
        }],
      });
      const [event] = hit(ctx, 1000);
      event.damageSnapshot.unresolved.scale = (build) => build.baseAtk / 100;
      event.damageSnapshot.unresolved.scaleFlat = (build) => build.baseAtk;

      expect(matches(ctx, 'lohen_willToWin10', event)).toBe(false);
      ctx.buildMaps[lohenId].baseAtk = 200;
      expect(matches(ctx, 'lohen_willToWin10', event)).toBe(true);
      expect(ctx.snapshots).toHaveLength(1);
    });

    it('includes Melt on the triggering hit in spec mode', () => {
      const ctx = makeFilterFixture({ specId: attackerId });
      ctx.states.aura.cryo = { element: 'cryo', gauge: 1 };
      runAction(ctx, {
        ownerId: attackerId,
        damage: {
          element: 'pyro',
          type: 'normalAttack',
          gauge: 1,
          compressed: { flat: 2000, mvs: {}, hitCount: 1 },
        },
      });

      expect(matches(ctx, 'lohen_willToWin10', ctx.hits[0])).toBe(true);
    });

    it('does not count separate reaction hits or actions without damage', () => {
      const ctx = makeFilterFixture();
      expect(matches(ctx, 'lohen_willToWin10', { action: { damage: { type: 'overloaded' } } }))
        .toBe(false);
      expect(matches(ctx, 'lohen_willToWin30', { action: {} })).toBe(false);
    });

    it('triggers during a spec rotation without reevaluating for later builds', () => {
      const team = [initMember(GI, lohenId), initMember(GI, attackerId)];
      const cache = buildCache({ gameId: GI, charId: attackerId, team });
      for (const id of [lohenId, attackerId]) {
        cache.member[id].effects = {};
        cache.member[id].staticEffects = {};
        cache.member[id].staticMap = {};
        cache.member[id].rotation = [];
        delete cache.member[id].rotationInit;
        delete cache.member[id].rotationUnison;
      }

      const damage = {
        element: 'physical',
        type: 'normalAttack',
        compressed: { flat: 0, mvs: { atk: 1000 }, hitCount: 1 },
      };
      cache.member[attackerId].rotation = [{
        ownerId: attackerId, duration: 1000, hitOffsets: [0], damage,
      }];
      cache.member[lohenId].effects.test = {
        key: 'lohen-test',
        ownerId: lohenId,
        stores: '$ally',
        use: [{
          when: 'hit',
          filter: { special: 'lohen_willToWin30' },
          action: [{ ownerId: lohenId, key: 'lohen-proc', damage }],
        }],
      };

      const result = runRotation(cache, { [lohenId]: {}, [attackerId]: {} }, { specId: attackerId });
      const snapshots = result.snapshots({ baseAtk: 0 });

      expect(snapshots.some((snapshot) => snapshot.key === 'lohen-proc')).toBe(true);
      expect(snapshots.find((snapshot) => snapshot.ownerId === attackerId).damage).toBe(0);
    });
  });

  it('completes recorded cycles longer than two minutes', () => {
    const { cache, id, equipMaps } = createCache(121000);
    const result = runRotation(cache, equipMaps, { specId: id });

    expect(result.durationSeconds).toBe(121);
    expect(result.snapshots({})).toHaveLength(1);
    expect(result.energyRecord[id]).toHaveLength(3);
  });

  it('uses the recorded duration consistently across scoring paths', () => {
    const { cache, id, equipMaps } = createCache();
    const action = { ...cache.member[id].rotation[0], duration: 1000 };
    delete action.energyCost;
    delete action.restoreEnergy;
    delete action.particles;
    cache.member[id].rotation.unshift(action);

    const result = runRotation(cache, equipMaps, { specId: id });
    const requirements = getEquipEnergyReqs(GI, result.energyRecord, equipMaps);
    const expectedDps = createGetPenaltyMult(cache, equipMaps, id, requirements, result)({}).damage;
    const calibration = createRunEquipMap(cache, equipMaps, id, requirements, { damage: 1 });
    const evaluate = createEvaluateEquipMap(cache, equipMaps, id);

    expect(expectedDps).toBeGreaterThan(0);
    const order = getRotationOrder(cache, equipMaps);
    expect(order.snapshots).toEqual(runRotation(cache, equipMaps).snapshots);
    expect(order.dps).toBeCloseTo(expectedDps);
    expect(calibration(equipMaps[id]).rates.damage).toBeCloseTo(expectedDps);
    expect(evaluate(equipMaps[id]).rates.damage).toBeCloseTo(expectedDps);
  });

  it('preserves elapsed time when the only action is a skipped ult', () => {
    const { cache, id, equipMaps } = createCache();
    const result = runRotation(cache, equipMaps, { specId: id });
    const requirements = getEquipEnergyReqs(GI, result.energyRecord, equipMaps);
    const skipped = runRotation(cache, equipMaps, { specId: id, disableUlt: id });

    expect(skipped.durationSeconds).toBe(2);
    expect(skipped.snapshots({})).toEqual([]);
    expect(createGetPenaltyMult(cache, equipMaps, id, requirements, result)().damage).toBe(0);
  });

  it('reports an error when a rotation cannot advance time', () => {
    const { cache, id, equipMaps } = createCache(0);
    expect(() => runRotation(cache, equipMaps, { specId: id }))
      .toThrow('Rotation cannot advance simulation time');
  });

  it('handles zero-valued cost and flat-energy records', () => {
    const records = {
      1: [
        { runtime: 0, type: 'cost', value: 0 },
        { runtime: 0, type: 'flat', value: 0 },
        { runtime: 0, type: 'cost', value: 30 },
        { runtime: 1000, type: 'mv', value: 6, energyRate: 1 },
      ],
    };

    expect(getEquipEnergyReqs(GI, records, { 1: {} })[1]).toBeCloseTo(4);
  });
});
