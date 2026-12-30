import { runRotation } from '../rotation';
import { getEquipEnergyReqs } from '../penalty';
import { createRunEquipMap } from '../calibrate/runEquipMap';

export function createEvaluateEquipMap(cache, equipMaps, evalId, calibration = { damage: 1 }) {
  const fullRotation = runRotation(cache, equipMaps, { specId: evalId });
  const equipEnergyReqs = getEquipEnergyReqs(cache.gameId, fullRotation.energyRecord, equipMaps);
  return createRunEquipMap(cache, equipMaps, evalId, equipEnergyReqs, calibration, { fullRotation });
}
