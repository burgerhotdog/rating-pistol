import { getEnergyLevel, getTotals, toMergedObj } from '@/utils';
import { runRotation } from '../rotation';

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

export function createGetPenaltyMult(cache, equipMaps, specId, equipEnergyReqs, fullRotation = runRotation(cache, equipMaps, specId)) {
  const { gameId, memberIds } = cache;
  const { baseMap, staticMap } = cache.member[specId];
  const rotations = [];
  const getEnergySlope = (record) => record.reduce((sum, entry) =>
    sum + (entry.type === 'cost' || entry.type === 'flat' ? 0 : entry.value), 0);

  for (const memberId of memberIds) {
    if (equipEnergyReqs[memberId] === 0) continue;
    const rotation = runRotation(cache, equipMaps, specId, memberId);
    rotations.push({
      memberId,
      ...rotation,
      fullEnergySlope: getEnergySlope(fullRotation.energyRecord[memberId]),
      skippedEnergySlope: getEnergySlope(rotation.energyRecord[memberId]),
    });
  }

  const initialEquipEnergy = getEnergyLevel(gameId, equipMaps[specId] ?? {});

  const getEnergy = (record, energyDelta) => record.reduce((sum, entry) => {
    if (entry.type === 'cost') return sum;
    if (entry.type === 'flat') return sum + entry.value;
    return sum + entry.value * (entry.energyRate + energyDelta);
  }, 0);

  return (equipMap = {}, resolvedTotals) => {
    const statMap = toMergedObj(baseMap, staticMap, equipMap, cache.teamResonance?.stats ?? {});
    const fullTotals = resolvedTotals ?? getTotals(fullRotation.snapshots(statMap));
    const fullRates = Object.fromEntries(
      Object.entries(fullTotals).map(([part, total]) => [part, total / fullRotation.durationSeconds]),
    );
    const rates = { ...fullRates };
    const energyDelta = getEnergyLevel(gameId, equipMap) - initialEquipEnergy;

    for (const rotation of rotations) {
      const { memberId, energyRecord, durationSeconds, fullEnergySlope, skippedEnergySlope } = rotation;
      const fullRecord = fullRotation.energyRecord[memberId];
      const cost = fullRecord.reduce((sum, entry) =>
        sum + (entry.type === 'cost' ? entry.value : 0), 0);
      if (cost <= 0) continue;

      const delta = memberId === specId ? energyDelta : 0;
      const fullEnergy = getEnergy(fullRecord, delta);
      if (fullEnergy >= cost) continue;

      // Estimate one ult cycle followed by enough no-ult cycles to recharge.
      const skippedEnergy = getEnergy(energyRecord[memberId], delta);
      const skippedCycles = skippedEnergy > 0
        ? Math.ceil((cost - fullEnergy) / skippedEnergy)
        : Infinity;
      const skippedTotals = getTotals(rotation.snapshots(statMap));

      let progress = 0;
      if (Number.isFinite(skippedCycles)) {
        const lowerSlope = fullEnergySlope + skippedCycles * skippedEnergySlope;
        const upperSlope = fullEnergySlope + (skippedCycles - 1) * skippedEnergySlope;

        if (lowerSlope > 0 && upperSlope > 0) {
          // Thresholds are offsets from the current equip ER, including negative offsets.
          const lower = (cost - fullEnergy - skippedCycles * skippedEnergy) / lowerSlope;
          const upper = (cost - fullEnergy - (skippedCycles - 1) * skippedEnergy) / upperSlope;
          progress = Math.max(0, Math.min(1, -lower / (upper - lower)));
        }
      }

      for (const part of Object.keys(rates)) {
        let averageRate = skippedCycles === Infinity
          ? skippedTotals[part] / durationSeconds
          : (fullTotals[part] + skippedCycles * skippedTotals[part]) /
            (fullRotation.durationSeconds + skippedCycles * durationSeconds);

        if (progress > 0) {
          const fasterRate = (fullTotals[part] + (skippedCycles - 1) * skippedTotals[part]) /
            (fullRotation.durationSeconds + (skippedCycles - 1) * durationSeconds);
          averageRate += (fasterRate - averageRate) * progress;
        }

        if (fullRates[part] === 0) {
          // Ratios cannot represent an output created only by skipping an ult.
          rates[part] += averageRate;
        } else {
          rates[part] *= averageRate / fullRates[part];
        }
      }
    }

    return rates;
  };
}
