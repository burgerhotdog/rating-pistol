import { toMergedObj } from '@/utils';
import { runFormula } from '../formula';

export const canSnapshot = (action = {}) =>
  action.damage?.compressed ||
  action.healing?.compressed ||
  action.shield?.compressed;

function getSplitScale(action, part) {
  if (part === 'damage') {
    return 1 / (action.hitOffsets?.length ?? 1);
  }

  if (part === 'healing') {
    return action.healing.targets.length;
  }

  return 1;
}

export const buildSnapshot = (ctx, action, part, options = {}) => {
  const { gameId } = ctx.cache;
  const { snapshotBuffs } = options;
  const snapshotOwnerId = action.ownerId;

  let { buffMap, buffSpecs, conditionalBuffs = [] } = snapshotBuffs ?? ctx.getBuffMap({
    memberId: snapshotOwnerId,
    action,
  });

  if (snapshotBuffs) {
    const live = ctx.getBuffMap({
      memberId: snapshotOwnerId,
      action,
      snapshot: 'live',
    });
    buffMap = toMergedObj(buffMap, live.buffMap);
    buffSpecs = [...buffSpecs, ...live.buffSpecs];
    conditionalBuffs = [...conditionalBuffs, ...live.conditionalBuffs];
  }

  const specSourceBuffMap = ctx.specId
    ? ctx.getBuffMap({ memberId: ctx.specId, ignoreSpecs: true }).buffMap
    : null;

  const stellarConductRxnMult = action.damage?.type === 'stellarConduct'
    ? ctx.states.aura?.stellarConduct?.multiplier
    : undefined;

  return {
    key: action.key,
    name: action.name,
    ownerId: action.ownerId,
    category: action.category,
    type: action.type,
    onFieldId: ctx.states.onFieldId,
    runtime: ctx.states.runtime,
    damageType: action.damage?.type,
    unresolved: {
      memo: new Map(),
      action,
      buffMap,
      buffSpecs,
      conditionalBuffs,
      specSourceBuffMap,
      splitScale: getSplitScale(action, part),
      formula: (statMap) => runFormula(gameId, part, action, statMap, stellarConductRxnMult),
      part,
    },
  };
}
