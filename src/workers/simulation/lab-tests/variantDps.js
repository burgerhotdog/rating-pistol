import { getTotals } from '@/utils';
import { runRotation } from '../rotation';
import { getTestOrders, withRotationOrder } from '../rotation-order';
import { getEquipEnergyReqs, getPenaltyMult } from '../penalty';

export function runVariantDps(cache, equipMaps, charId, memberOverride) {
  const variantCache = {
    ...cache,
    member: {
      ...cache.member,
      [charId]: {
        ...cache.member[charId],
        ...memberOverride,
      },
    },
  };

  const { snapshots, energyRecord, durationSeconds } = runRotation(variantCache, equipMaps, undefined, true);
  const equipEnergyReqs = getEquipEnergyReqs(cache.gameId, energyRecord, equipMaps);
  const penaltyMult = getPenaltyMult(cache.gameId, equipEnergyReqs, equipMaps);
  const totals = getTotals(snapshots);
  return totals.damage * penaltyMult / durationSeconds;
}

export function runBestVariantDps(cache, equipMaps, charId, memberOverride) {
  let bestDps = -Infinity;

  for (const order of getTestOrders(cache.gameId, cache.memberIds)) {
    const orderCache = withRotationOrder(cache, order);
    const dps = runVariantDps(orderCache, equipMaps, charId, memberOverride);

    if (dps > bestDps) {
      bestDps = dps;
    }
  }

  return bestDps;
}
