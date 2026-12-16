import { runWeaponTests } from './weapon';
import { runSetBonusTests } from './runSetBonusTests';

export function runLabTests(cache, equipMaps) {
  const { charId } = cache;

  const weaponResults = runWeaponTests(cache, equipMaps, charId);
  const setResults = runSetBonusTests(cache, equipMaps, charId);

  return {
    weaponResults,
    setResults,
  };
}
