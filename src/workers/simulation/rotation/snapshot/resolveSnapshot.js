import { evaluateFilter, getAttr, toStatMap, resolveBuffSpecs } from '@/utils';
import { getUsedAttrs } from '../formula/solver';
import { resolveElevationSnapshot } from './resolveElevationSnapshot';

function applyAmpScale(value, scale) {
  if (typeof scale !== 'function') {
    return value * scale;
  }

  return (buildMap) => value * scale(buildMap);
}

function getMemoEntry(memo, scaleFlat) {
  let entry = memo.get(scaleFlat);

  if (!entry) {
    entry = {};
    memo.set(scaleFlat, entry);
  }

  return entry;
}

function getThresholdProgress(attrFilter, baseBuildMap, testBuildMap) {
  let progress = 1;

  for (const attr in attrFilter) {
    const condition = attrFilter[attr];
    if (!condition || typeof condition !== 'object' || Array.isArray(condition)) {
      return 0;
    }

    const baseValue = getAttr(attr, baseBuildMap);
    const testValue = getAttr(attr, testBuildMap);

    for (const operator in condition) {
      const threshold = condition[operator];
      let attrProgress;

      switch (operator) {
        case '>':
        case '>=':
          if (baseValue >= threshold) return 0;
          attrProgress = (testValue - baseValue) / (threshold - baseValue);
          break;

        case '<':
        case '<=':
          if (baseValue <= threshold) return 0;
          attrProgress = (baseValue - testValue) / (baseValue - threshold);
          break;

        default:
          return 0;
      }

      progress = Math.min(progress, Math.max(0, Math.min(1, attrProgress)));
    }
  }

  return progress;
}

function resolveConditionalBuffs(conditionalBuffs, baseBuildMap, testBuildMap) {
  const buffMap = {};
  const buffSpecs = [];
  const attrMap = {};

  for (const { candidates } of conditionalBuffs) {
    const selectedIndex = candidates.findIndex(({ buff }) => {
      const attrFilter = buff.filter?.attrMap;
      if (!attrFilter) return true;

      for (const attr in attrFilter) {
        attrMap[attr] ??= getAttr(attr, testBuildMap);
      }

      return evaluateFilter(attrMap, attrFilter);
    });
    const selected = candidates[selectedIndex];
    let thresholdCandidate;
    let thresholdProgress = 0;

    for (let index = 0; index < candidates.length; index++) {
      if (selectedIndex !== -1 && index >= selectedIndex) break;

      const candidate = candidates[index];
      const attrFilter = candidate.buff.filter?.attrMap;
      if (!attrFilter) continue;

      const progress = getThresholdProgress(attrFilter, baseBuildMap, testBuildMap);
      if (progress > thresholdProgress) {
        thresholdCandidate = candidate;
        thresholdProgress = progress;
      }
    }

    const selectedWeight = selected ? 1 - thresholdProgress : 0;
    const weighted = [
      selected && { ...selected, weight: selectedWeight },
      thresholdCandidate && { ...thresholdCandidate, weight: thresholdProgress },
    ].filter(Boolean);

    for (const { buff, buffMult, weight } of weighted) {
      for (const stat in buff.stats) {
        buffMap[stat] = (buffMap[stat] ?? 0) + buff.stats[stat] * buffMult * weight;
      }

      if (buff.specs && weight > 0) {
        buffSpecs.push({ specs: buff.specs, buffMult: buffMult * weight });
      }
    }
  }

  return {
    buffMap,
    buffSpecs,
  };
}

export const resolveSnapshot = (ctx, snapshot) => {
  const { gameId } = ctx.cache;
  const { unresolved } = snapshot;
  if (!unresolved) return;

  if (unresolved.elevation) {
    resolveElevationSnapshot(ctx, snapshot);
    return;
  }

  const {
    memo,
    part,
    ownerId,
    action,
    buffMap,
    buffSpecs,
    conditionalBuffs = [],
    specSourceBuffMap,
    formula,
    splitScale = 1,
  } = unresolved;

  const isTrueDamage = part === 'damage' && action.damage.true;
  const dew = isTrueDamage ? 1 : unresolved.dew ?? 1;
  const scale = isTrueDamage ? 1 : unresolved.scale ?? 1;
  const scaleFlat = isTrueDamage ? 0 : unresolved.scaleFlat ?? 0;

  const statMapOwnerId = action?.ownerId ?? ownerId;
  const statMapOwnerIdBuildMap = ctx.buildMaps[statMapOwnerId];

  const isSpecIdAction = statMapOwnerId === ctx.specId;

  const applyScale = (value) => applyAmpScale(value * splitScale * dew, scale);

  const partMemo = getMemoEntry(memo, scaleFlat);

  // Can be resolved now
  // Not in spec mode
  if (!ctx.specId) {
    const statMap = toStatMap(
      gameId,
      statMapOwnerIdBuildMap,
      buffMap,
      { damageFlat: scaleFlat },
    );

    const value = partMemo.value ??= formula(statMap);
    snapshot[part] = applyScale(value);
    return;
  }

  const usedAttrs = unresolved.usedAttrs ?? getUsedAttrs(gameId, action, part);

  // A function scaleFlat is a reaction flat bonus that reads EM and reaction bonus
  // from the tested build, so any spec buff can feed into it
  const usesSpecs = buffSpecs.some(({ specs }) =>
    typeof scaleFlat === 'function' ||
    Object.keys(specs).some((stat) => usedAttrs.has(stat))
  ) || conditionalBuffs.some(({ candidates }) =>
    candidates.some(({ buff }) => buff.specs && (
      typeof scaleFlat === 'function' ||
      Object.keys(buff.specs).some((stat) => usedAttrs.has(stat))
    ))
  );
  const usesTestBuild = usesSpecs || conditionalBuffs.length > 0;

  // Can be resolved now
  // Action is not from specId and uses no variable buffs from specId
  if (!isSpecIdAction && !usesTestBuild) {
    const statMap = toStatMap(
      gameId,
      statMapOwnerIdBuildMap,
      buffMap,
      { damageFlat: scaleFlat },
    );

    const value = partMemo.value ??= formula(statMap);
    snapshot[part] = applyScale(value);
    return;
  }

  // Action is from specId but has no variable buffs from specId
  if (!usesTestBuild) {
    snapshot[part] = (testBuildMap) => {
      if (partMemo.buildMap !== testBuildMap) {
        const damageFlat = typeof scaleFlat !== 'function'
          ? scaleFlat
          : scaleFlat(testBuildMap);

        const statMap = toStatMap(
          gameId,
          testBuildMap,
          buffMap,
          { damageFlat },
        );

        partMemo.buildMap = testBuildMap;
        partMemo.value = formula(statMap) * splitScale * dew;
      }

      const value = partMemo.value;

      return typeof scale !== 'function'
        ? value * scale
        : value * scale(testBuildMap);
    };
    return;
  }

  // Action is not from specId but has variable buffs from specId
  if (!isSpecIdAction) {
    snapshot[part] = (testBuildMap) => {
      if (partMemo.buildMap !== testBuildMap) {
        const baseBuildMap = ctx.cache.member[ctx.specId].baseMap;
        const conditional = resolveConditionalBuffs(
          conditionalBuffs,
          baseBuildMap,
          testBuildMap,
        );
        const testBuffedMap = toStatMap(
          gameId,
          testBuildMap,
          specSourceBuffMap,
          conditional.buffMap,
        );
        const resolvedBuffs = resolveBuffSpecs(
          [...buffSpecs, ...conditional.buffSpecs],
          testBuffedMap,
          testBuildMap,
        );
        const damageFlat = typeof scaleFlat !== 'function'
          ? scaleFlat
          : scaleFlat(testBuildMap);

        const statMap = toStatMap(
          gameId,
          statMapOwnerIdBuildMap,
          buffMap,
          conditional.buffMap,
          resolvedBuffs,
          { damageFlat },
        );

        partMemo.buildMap = testBuildMap;
        partMemo.value = formula(statMap) * splitScale * dew;
      }

      const value = partMemo.value;

      return typeof scale !== 'function'
        ? value * scale
        : value * scale(testBuildMap);
    };
    return;
  }

  // Action is from specId and has variable buffs from specId
  snapshot[part] = (testBuildMap) => {
    if (partMemo.buildMap !== testBuildMap) {
      const baseBuildMap = ctx.cache.member[ctx.specId].baseMap;
      const conditional = resolveConditionalBuffs(
        conditionalBuffs,
        baseBuildMap,
        testBuildMap,
      );
      const testBuffedMap = toStatMap(
        gameId,
        testBuildMap,
        specSourceBuffMap,
        conditional.buffMap,
      );
      const resolvedBuffs = resolveBuffSpecs(
        [...buffSpecs, ...conditional.buffSpecs],
        testBuffedMap,
        testBuildMap,
      );
      const damageFlat = typeof scaleFlat !== 'function'
        ? scaleFlat
        : scaleFlat(testBuildMap);

      const statMap = toStatMap(
        gameId,
        testBuildMap,
        buffMap,
        conditional.buffMap,
        resolvedBuffs,
        { damageFlat },
      );

      partMemo.buildMap = testBuildMap;
      partMemo.value = formula(statMap) * splitScale * dew;
    }

    const value = partMemo.value;

    return typeof scale !== 'function'
      ? value * scale
      : value * scale(testBuildMap);
  };
};
