import { runWeaponTests } from './weapon';
import { runSetBonusTests } from './runSetBonusTests';

export function runLabTests(cache, equipMaps, type, selections) {
  const { charId } = cache;

  if (type === 'weapons') {
    return runWeaponTests(cache, equipMaps, charId, selections);
  }
  if (type === 'sets') {
    return runSetBonusTests(cache, equipMaps, charId, selections);
  }

  throw new Error(`Unknown lab comparison type: ${type}`);
}
