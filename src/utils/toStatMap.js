import { ZZZ } from '@/data';
import { getAttr } from './getAttr';
import { toMergedObj } from './merge';

// ZZZ buffs received in combat (atk%, hp%, def%, impact%, anomalyMastery%) scale off
// the attribute's value before entering combat instead of stacking multiplicatively
// with it, and any combat flat bonus is added after. Converting the combat percent
// into an equivalent flat bonus (scaled off the static build) lets getAttr combine
// everything with the usual base * (1 + percent) + flat formula.
const COMBAT_ATTRS = ['atk', 'hp', 'def', 'impact', 'anomalyMastery'];

function foldCombatPercents(buildMap, dynamicMap) {
  let result = dynamicMap;

  for (const attr of COMBAT_ATTRS) {
    const percentKey = `${attr}%`;
    const combatPercent = dynamicMap[percentKey];
    if (!combatPercent) continue;

    if (result === dynamicMap) result = { ...dynamicMap };
    delete result[percentKey];
    result[attr] = (result[attr] ?? 0) + combatPercent * getAttr(attr, buildMap);
  }

  return result;
}

// Merges a member's static build map with any number of dynamic (in-combat) stat
// maps into a single statMap suitable for getAttr/formula consumption. For ZZZ,
// dynamic atk/hp/def/impact/anomalyMastery percent buffs are folded into a flat
// bonus relative to buildMap's pre-combat value before merging.
export function toStatMap(gameId, buildMap, ...dynamicMaps) {
  const dynamicMap = toMergedObj(...dynamicMaps);

  if (gameId !== ZZZ) {
    return toMergedObj(buildMap, dynamicMap);
  }

  return toMergedObj(buildMap, foldCombatPercents(buildMap, dynamicMap));
}
