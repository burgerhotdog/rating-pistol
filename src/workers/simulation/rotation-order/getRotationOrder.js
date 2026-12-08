import { CHARACTER, WW } from '@/data';
import { getTotals } from '@/utils';
import { runRotation } from '../rotation';
import { getEquipEnergyReqs, getPenaltyMult } from '../penalty';

function getPermutations(arr) {
  if (arr.length <= 1) return [arr];

  return arr.flatMap((id, i) =>
    getPermutations(arr.filter((_, j) => i !== j))
      .map((rest) => [id, ...rest])
  );
}

function testOrder(cache, equipMaps, order) {
  const testCache = withRotationOrder(cache, order);

  const { snapshots, energyRecord, durationSeconds } = runRotation(testCache, equipMaps, undefined, true);
  const totals = getTotals(snapshots);
  const equipEnergyReqs = getEquipEnergyReqs(cache.gameId, energyRecord, equipMaps);

  const penaltyMult = getPenaltyMult(cache.gameId, equipEnergyReqs, equipMaps);

  const dps = totals.damage * penaltyMult / durationSeconds;

  return {
    rotationOrder: order,
    snapshots,
    dps,
    equipEnergyReqs,
  };
}

export function withRotationOrder(cache, order) {
  return {
    ...cache,
    ...(order.length === 5 ? {
      rotationOrder: order,
    } : {
      memberIds: order,
      rotationOrder: undefined,
    }),
  };
}

export function getTestOrders(gameId, memberIds) {
  const [first, ...rest] = memberIds;

  if (
    gameId === WW &&
    Object.hasOwn(CHARACTER[WW][first], 'unison') &&
    memberIds.length === 3
  ) {
    const [a, b, c] = memberIds;
    return [[c, b, a, b, a]];
  }

  const permutations = getPermutations(rest);
  return permutations.map((perm) => [first, ...perm]);
}

export function getRotationOrder(cache, equipMaps) {
  let bestResults = { dps: -Infinity };

  const testOrders = getTestOrders(cache.gameId, cache.memberIds);

  for (const order of testOrders) {
    const testResults = testOrder(cache, equipMaps, order);

    if (testResults.dps > bestResults.dps) {
      bestResults = testResults;
    }
  }

  return bestResults;
}
