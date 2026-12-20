import { getAttr, toMergedObj } from '@/utils';
import { initStates, initPassives } from './states';
import { runAction, runCommands, runEffects, getBuffMap, runFilter } from './core';
import { hasRule } from './rules';

const initBuildMaps = (cache, equipMaps) => {
  const { memberIds, member, teamResonance = {} } = cache;
  const buildMaps = {};

  for (const id of memberIds) {
    const { baseMap, staticMap } = member[id];
    const equipMap = equipMaps[id] ?? {};
    const teamMap = teamResonance.stats ?? {};

    buildMaps[id] = toMergedObj(baseMap, staticMap, equipMap, teamMap);
  }

  return buildMaps;
};

const initAttrMaps = (buildMaps) => {
  const attrMaps = {};

  for (const [id, buildMap] of Object.entries(buildMaps)) {
    const attrMap = {};

    for (const stat in buildMap) {
      const attr = stat.startsWith('base')
        ? stat[4].toLowerCase() + stat.slice(5)
        : stat;

      if (!Object.hasOwn(attrMap, attr)) {
        attrMap[attr] = getAttr(attr, buildMap);
      }
    }

    attrMaps[id] = attrMap;
  }

  return attrMaps;
};

export function initCtx(cache, equipMaps, specId, disableUlt, logsEnabled) {
  const { gameId, memberIds } = cache;

  const buildMaps = initBuildMaps(cache, equipMaps);
  const attrMaps = initAttrMaps(buildMaps);

  const ctx = {
    cache,
    specId,
    states: initStates(gameId, memberIds),
    snapshots: [],
    saveSnapshots: false,
    energyRecord: Object.fromEntries(memberIds.map((id) => [id, []])),
    buildMaps,
    attrMaps,
    disableUlt,
    logsEnabled,
  };

  ctx.hasRule = (rule) => hasRule(ctx, rule);
  ctx.getBuffMap = (options) => getBuffMap(ctx, options);
  ctx.runFilter = (filter, effOwnerId, event, fieldId) => runFilter(ctx, filter, effOwnerId, event, fieldId);
  ctx.runCommands = (sourceId, commands, applier, state) => runCommands(ctx, sourceId, commands, applier, state);
  ctx.runEffects = (when, event) => runEffects(ctx, when, event);
  ctx.runAction = (action, options) => runAction(ctx, action, options);

  initPassives(ctx);

  return ctx;
}
