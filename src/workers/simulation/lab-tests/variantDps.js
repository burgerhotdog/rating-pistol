import { runRotation } from '../rotation';
import { getTestOrders, withRotationOrder } from '../rotation-order';
import { getEquipEnergyReqs, createGetPenaltyMult } from '../penalty';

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

  const fullRotation = runRotation(variantCache, equipMaps, { specId: charId });
  const equipEnergyReqs = getEquipEnergyReqs(cache.gameId, fullRotation.energyRecord, equipMaps);
  const getAdjustedRates = createGetPenaltyMult(variantCache, equipMaps, charId, equipEnergyReqs, fullRotation);
  return getAdjustedRates(equipMaps[charId]).damage;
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
