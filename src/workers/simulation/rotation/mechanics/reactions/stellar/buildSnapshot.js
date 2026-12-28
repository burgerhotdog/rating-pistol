import { GI } from '@/data';
import { getCritMult, getResMult } from '../../../formula';
import { getAttr } from '@/utils';

const LEVEL_MULTIPLIER = 1446.85;

const getEmBonus = (statMap) => {
  const em = getAttr('elementalMastery', statMap);
  return (6 * em) / (2000 + em);
}

function damageFormula(statMap, rxnMultiplier, rxnElement) {
  const baseDamage = (
    rxnMultiplier * LEVEL_MULTIPLIER *
    (1 + getAttr('stellarGlimmerBaseDmg%', statMap) + getAttr('stellarSwirlBaseDmg%', statMap)) *
    (1 + getEmBonus(statMap) + getAttr('stellarGlimmerReactionBonus%', statMap) + getAttr('stellarSwirlReactionBonus%', statMap)) +
    getAttr('stellarGlimmerFlat', statMap) + getAttr('stellarSwirlFlat', statMap)
  );

  return (
    baseDamage *
    getCritMult(statMap) *
    getResMult(GI, rxnElement, statMap) *
    (1 + getAttr('elevation%', statMap)) *
    (1 + getAttr('stellarSwirlExtraStrikeChance%', statMap))
  );
}

function getUsedAttrs(rxnElement) {
  return new Set([
    'stellarSwirlBaseDmg%',
    'stellarGlimmerBaseDmg%',
    'elementalMastery',
    'stellarSwirlReactionBonus%',
    'stellarGlimmerReactionBonus%',
    'stellarSwirlFlat',
    'stellarGlimmerFlat',
    'critRate%',
    'critDmg%',
    'resReduction%',
    `${rxnElement}ResReduction%`,
    'elementalResReduction%',
    'resIgnore%',
    `${rxnElement}ResIgnore%`,
    'elementalResIgnore%',
    'stellarSwirlExtraStrikeChance%',
    'elevation%',
  ]);
}

export function buildSnapshot(ctx, rxnMultiplier, element) {
  const mockAction = { damage: { type: 'stellarSwirl', element } };
  const specSourceBuffMap = ctx.specId
    ? ctx.getBuffMap({ memberId: ctx.specId, ignoreSpecs: true }).buffMap
    : null;

  const allMemberBuffs = {};
  for (const memberId of ctx.cache.memberIds) {
    const { buffMap, buffSpecs } = ctx.getBuffMap({ memberId, action: mockAction });

    allMemberBuffs[memberId] = { buffMap, buffSpecs };
  }

  return {
    key: 'system:stellarSwirl',
    name: 'Stellar Swirl',
    type: 'stellarReaction',
    ownerId: 'system',
    onFieldId: ctx.states.onFieldId,
    runtime: ctx.states.runtime,
    damageType: 'stellarSwirl',
    unresolved: {
      elevation: true,
      memo: {},
      allMemberBuffs,
      specSourceBuffMap,
      scale: 1,
      part: 'damage',
      formula: (statMap) => damageFormula(statMap, rxnMultiplier, element),
      usedAttrs: getUsedAttrs(element),
    },
  };
}
