import { getEnergyLevel } from '@/utils';

export function getEquipEnergyReqs(gameId, energyRecord, equipMaps) {
  const equipEnergyReqs = {};

  for (const idStr in energyRecord) {
    let totalCost = 0;
    let totalFlat = 0;

    let particleValueSum = 0;
    let bonusEnergySum = 0;

    const equipEnergyRate = getEnergyLevel(gameId, equipMaps[idStr]);

    for (const { type, value, energyRate } of energyRecord[idStr]) {
      if (type === 'cost') {
        totalCost += value;
      } else if (type === 'flat') {
        totalFlat += value;
      } else {
        particleValueSum += value;
        bonusEnergySum += value * (energyRate - equipEnergyRate);
      }
    }

    const effectiveCost = Math.max(0, totalCost - totalFlat);

    if (effectiveCost === 0) {
      equipEnergyReqs[idStr] = 0;
      continue;
    }

    equipEnergyReqs[idStr] = particleValueSum > 0
      ? Math.max(0, (effectiveCost - bonusEnergySum) / particleValueSum)
      : Infinity;
  }

  return equipEnergyReqs;
}

export function getPenaltyMult(gameId, equipEnergyReqs, equipMaps) {
  let penaltyMult = 1;

  for (const idStr in equipEnergyReqs) {
    const equipEnergyReq = equipEnergyReqs[idStr];
    const equipEnergyRate = getEnergyLevel(gameId, equipMaps[idStr]);

    if (equipEnergyRate >= equipEnergyReq) continue;

    penaltyMult *= (equipEnergyRate + 1) / (equipEnergyReq + 1);
  }

  return penaltyMult;
}
