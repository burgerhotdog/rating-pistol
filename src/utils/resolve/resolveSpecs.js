import { getAttr } from '../getAttr';

// statMap is the source's live (in-combat) stat map. buildMap is its static,
// pre-combat build map; it defaults to statMap so callers that never use
// `preCombat` specs (e.g. GI, WW) can omit it. A spec flagged `preCombat: true`
// (e.g. ZZZ's Astra scaling off her own initial ATK) reads attr from buildMap
// instead of statMap (e.g. ZZZ's Miyabi scaling off her current crit rate).
export const resolveSpecs = (specs, statMap, buildMap = statMap) => {
  const resolved = {};

  for (const stat in specs) {
    const {
      attr,
      step,
      value,
      offset = 0,
      maxValue = Infinity,
      preCombat,
    } = specs[stat];

    const attrValue = getAttr(attr, preCombat ? buildMap : statMap);

    if (attrValue <= offset) continue;

    const statValue = (attrValue - offset) / step * value;
    resolved[stat] = Math.min(statValue, maxValue);
  }

  return resolved;
};

export const resolveBuffSpecs = (buffSpecs, statMap, buildMap = statMap) => {
  const resolved = {};

  for (const { specs, buffMult } of buffSpecs) {
    const resolvedSpecs = resolveSpecs(specs, statMap, buildMap);

    for (const stat in resolvedSpecs) {
      resolved[stat] = (resolved[stat] ?? 0) + resolvedSpecs[stat] * buffMult;
    }
  }

  return resolved;
};
