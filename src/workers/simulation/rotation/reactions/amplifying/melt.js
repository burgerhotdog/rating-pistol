import { getAttr, toMergedObj, resolveBuffSpecs } from '@/utils';
import { getBuffMap } from '../../getStatMap';
import { consumeAura } from '../../states';

function emBonus(statMap) {
  const emValue = getAttr('elementalMastery', statMap);
  return (2.78 * emValue) / (1400 + emValue);
}

function reactionBonus(reaction, statMap) {
  return getAttr(`${reaction}ReactionBonus%`, statMap);
}

function ampFormula(reaction, statMap) {
  return 1 + emBonus(statMap) + reactionBonus(reaction, statMap);
}

function getAmpMultiplier(ctx, reaction, ownerId, isForward, action) {
  const reactionMultiplier = isForward ? 2 : 1.5;

  const { buffMap, buffSpecs } = getBuffMap(ctx, { memberId: ownerId, action });

  const statMapOwnerIdBuildMap = ctx.buildMaps[ownerId];

  if (!ctx.specId) {
    const statMap = toMergedObj(statMapOwnerIdBuildMap, buffMap);
    return reactionMultiplier * ampFormula(reaction, statMap);
  }

  const isSpecIdAction = ownerId === ctx.specId;

  const usedAttrs = new Set([
    'elementalMastery',
    `${reaction}ReactionBonus%`,
  ]);

  const usesSpecs = buffSpecs.some(({ specs }) =>
    Object.keys(specs).some((stat) => usedAttrs.has(stat))
  );

  if (!isSpecIdAction && !usesSpecs) {
    const statMap = toMergedObj(statMapOwnerIdBuildMap, buffMap);
    return reactionMultiplier * ampFormula(reaction, statMap);
  }

  // Action is from specId but has no variable buffs from specId
  if (!usesSpecs) {
    return (testBuildMap) => {
      const statMap = toMergedObj(testBuildMap, buffMap);
      return reactionMultiplier * ampFormula(reaction, statMap);
    };
  }

  const testBuffMap = getBuffMap(ctx, { memberId: ctx.specId, ignoreSpecs: true }).buffMap;

  // Action is not from specId but has variable buffs from specId
  if (!isSpecIdAction) {
    const partiallyBuffedMap = toMergedObj(statMapOwnerIdBuildMap, buffMap);

    return (testBuildMap) => {
      const testBuffedMap = toMergedObj(testBuildMap, testBuffMap);
      const resolvedBuffs = resolveBuffSpecs(buffSpecs, testBuffedMap);
      const statMap = toMergedObj(partiallyBuffedMap, resolvedBuffs);

      return reactionMultiplier * ampFormula(reaction, statMap);
    };
  }

  // Action is from specId and has variable buffs from specId
  return (testBuildMap) => {
    const testBuffedMap = toMergedObj(testBuildMap, testBuffMap);
    const resolvedBuffs = resolveBuffSpecs(buffSpecs, testBuffedMap);
    const statMap = toMergedObj(testBuildMap, buffMap, resolvedBuffs);

    return reactionMultiplier * ampFormula(reaction, statMap);
  };
}

const meltReaction = {
  reaction: 'melt',
  elements: ['pyro', 'cryo'],
};

export function reactMelt(ctx, ownerId, isForward, gaugeUnits, action) {
  const auraStore = ctx.states.aura;
  const unitModifier = isForward ? 2 : 0.5;

  const mult = getAmpMultiplier(ctx, 'melt', ownerId, isForward, action);
  const units = gaugeUnits * unitModifier;

  let excess;

  if (isForward) {
    excess = Math.min(
      consumeAura(auraStore, 'frozen', units),
      consumeAura(auraStore, 'cryo', units),
    );
  } else {
    excess = Math.min(
      consumeAura(auraStore, 'burning', units),
      consumeAura(auraStore, 'pyro', units),
    );
  }

  ctx.runEffects('reaction', { ownerId, action, reaction: meltReaction });

  return { excess: excess / unitModifier, mult };
}
