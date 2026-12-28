import { GI } from '@/data';
import { getAttr } from '@/utils';
import { getCritMult, getResMult } from '../../../formula';

const LEVEL_MULTIPLIER = 1446.85;

function getEmBonus(statMap) {
  const em = getAttr('elementalMastery', statMap);
  return (6 * em) / (2000 + em);
}

function damageFormula(statMap, rxnKey, rxnMultiplier, rxnElement) {
  const baseDamage = (
    rxnMultiplier * LEVEL_MULTIPLIER *
    (1 + getAttr(`lunarBaseDmg%`, statMap) + getAttr(`${rxnKey}BaseDmg%`, statMap)) *
    (1 + getEmBonus(statMap) + getAttr(`lunarReactionBonus%`, statMap) + getAttr(`${rxnKey}ReactionBonus%`, statMap)) +
    getAttr(`lunarFlat`, statMap) + getAttr(`${rxnKey}Flat`, statMap)
  );

  return (
    baseDamage *
    getCritMult(statMap) *
    getResMult(GI, rxnElement, statMap) *
    (1 + getAttr('elevation%', statMap)) *
    (1 + getAttr(`${rxnKey}ExtraStrikeChance%`, statMap))
  );
}

function getUsedAttrs(rxnKey, rxnElement) {
  return new Set([
    `${rxnKey}BaseDmg%`,
    'lunarBaseDmg%',
    'elementalMastery',
    `${rxnKey}ReactionBonus%`,
    'lunarReactionBonus%',
    `${rxnKey}Flat`,
    'lunarFlat',
    'critRate%',
    'critDmg%',
    'resReduction%',
    `${rxnElement}ResReduction%`,
    'elementalResReduction%',
    'resIgnore%',
    `${rxnElement}ResIgnore%`,
    'elementalResIgnore%',
    `${rxnKey}ExtraStrikeChance%`,
    'elevation%',
  ]);
}

function handleLunarCharged(snapshot) {
  snapshot.key = 'system:lunarCharged';
  snapshot.name = 'Lunar Charged';
  snapshot.type = 'lunarReaction';
  snapshot.damageType = 'lunarCharged';

  snapshot.unresolved.formula = (statMap) => damageFormula(statMap, 'lunarCharged', 3, 'electro');
  snapshot.unresolved.usedAttrs = getUsedAttrs('lunarCharged', 'electro');
}

function handleLunarCrystallize(snapshot) {
  snapshot.key = 'system:lunarCrystallize';
  snapshot.name = 'Lunar Crystallize';
  snapshot.type = 'lunarReaction';
  snapshot.damageType = 'lunarCrystallize';

  snapshot.unresolved.formula = (statMap) => damageFormula(statMap, 'lunarCrystallize', 1.6, 'geo');
  snapshot.unresolved.usedAttrs = getUsedAttrs('lunarCrystallize', 'geo');
}

export function buildSnapshot(ctx, rxnKey) {
  const rxnElem = rxnKey === 'lunarCharged' ? 'electro' : 'geo';
  const mockAction = { damage: { type: rxnKey, element: rxnElem } };
  const specSourceBuffMap = ctx.specId
    ? ctx.getBuffMap({ memberId: ctx.specId, ignoreSpecs: true }).buffMap
    : null;

  const allMemberBuffs = {};
  for (const memberId of ctx.cache.memberIds) {
    const { buffMap, buffSpecs } = ctx.getBuffMap({ memberId, action: mockAction });

    allMemberBuffs[memberId] = { buffMap, buffSpecs };
  }

  const snapshot = {
    ownerId: 'system',
    onFieldId: ctx.states.onFieldId,
    runtime: ctx.states.runtime,
    unresolved: {
      elevation: true,
      memo: {},
      allMemberBuffs,
      specSourceBuffMap,
      scale: 1,
      part: 'damage',
    },
  };

  switch (rxnKey) {
    case 'lunarCharged':
      handleLunarCharged(snapshot);
      break;

    case 'lunarCrystallize':
      handleLunarCrystallize(snapshot);
      break;
  }

  return snapshot;
}
