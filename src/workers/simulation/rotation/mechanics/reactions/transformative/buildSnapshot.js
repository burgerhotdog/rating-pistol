import { GI } from '@/data';
import { getAttr } from '@/utils';
import { getResMult } from '../../../formula';

const LEVEL_MULTIPLIER = 1446.85;

const getEmBonus = (em) => (16 * em) / (2000 + em);

const RXN_MULTIPLIERS = {
  hyperbloom: 3,
  burgeon: 3,
  shattered: 3,
  overloaded: 2.75,
  electroCharged: 2,
  bloom: 2,
  superconduct: 1.5,
  swirl: 0.6,
  burning: 0.25,
};

function baseDamage(statMap, rxnKey, foamHealing) {
  if (rxnKey === 'oceanHuedClam') {
    return foamHealing * 0.9;
  }

  const em = getAttr('elementalMastery', statMap);

  return (
    RXN_MULTIPLIERS[rxnKey] * LEVEL_MULTIPLIER *
    (1 + getEmBonus(em) + getAttr(`${rxnKey}ReactionBonus%`, statMap)) +
    getAttr(`${rxnKey}Flat`, statMap)
  );
}

function reactionFormula(statMap, rxnKey, rxnElement, specialCritMult, foamHealing) {
  return (
    baseDamage(statMap, rxnKey, foamHealing) *
    specialCritMult *
    getResMult(GI, rxnElement, statMap)
  );
}

function getUsedAttrs(rxnKey, rxnElement) {
  if (rxnKey === 'oceanHuedClam') {
    return new Set([`physicalResReduction%`]);
  }

  return new Set([
    'elementalMastery',
    `${rxnKey}ReactionBonus%`,
    `${rxnKey}Flat`,
    `${rxnElement}ResReduction%`,
  ]);
}

export function buildSnapshot(ctx, ownerId, rxnKey, reactionElement) {
  const mockAction = {
    damage: {
      ...(rxnKey !== 'oceanHuedClam' && { type: rxnKey }),
      element: reactionElement,
    },
  };

  const { buffMap, buffSpecs } = ctx.getBuffMap({ memberId: ownerId, action: mockAction });

  const specSourceBuffMap = ctx.specId
    ? ctx.getBuffMap({ memberId: ctx.specId, ignoreSpecs: true }).buffMap
    : null;

  const foamHealing = rxnKey === 'oceanHuedClam'
    ? ctx.states.rules.oceanHuedClam?.value
    : null;

  let specialCritRate = 0;

  if (
    rxnKey === 'burning' ||
    rxnKey === 'bloom' ||
    rxnKey === 'hyperbloom' ||
    rxnKey === 'burgeon'
  ) {
    if (ctx.hasRule('nahidaC2')) {
      specialCritRate += 0.2;
    }
  }

  if (
    rxnKey === 'bloom' ||
    rxnKey === 'hyperbloom' ||
    rxnKey === 'burgeon'
  ) {
    if (ctx.hasRule('laumaA1')) {
      specialCritRate += 0.15;
    }
  }

  const specialCritMult = (specialCritRate * 2) + (1 - specialCritRate);

  return {
    key: `system:${rxnKey}`,
    ownerId: 'system',
    type: 'transformativeReaction',
    damageType: rxnKey,
    onFieldId: ctx.states.onFieldId,
    runtime: ctx.states.runtime,
    unresolved: {
      memo: new Map(),
      ownerId,
      buffMap,
      buffSpecs,
      specSourceBuffMap,
      scale: 1,
      part: 'damage',
      reactionElement,
      formula: (statMap) => reactionFormula(statMap, rxnKey, reactionElement, specialCritMult, foamHealing),
      usedAttrs: getUsedAttrs(rxnKey, reactionElement),
    },
  };
}
