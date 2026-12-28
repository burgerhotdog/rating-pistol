import { ZZZ } from '@/data';
import { getAttr } from '@/utils';
import { getDefMult, getResMult } from '../../formula';

function damageFormula(statMap, element, disorderMultiplier) {
  const anomalyBaseDmg = disorderMultiplier * getAttr('atk', statMap);
  const anomalyProficiencyMult = getAttr('anomalyProficiency', statMap) * 0.01;
  const anomalyLevelMult = 1 + (1 / 59) * (60 - 1);

  const dmgBonusMult = (
    1 +
    getAttr('dmgBonus%', statMap) +
    getAttr('disorderDmgBonus%', statMap) +
    getAttr(`${element}DmgBonus%`, statMap)
  );

  return (
    anomalyBaseDmg *
    anomalyProficiencyMult * anomalyLevelMult *
    dmgBonusMult *
    getDefMult(ZZZ, statMap) *
    getResMult(ZZZ, element, statMap)
  );
}

function getUsedAttrs(element) {
  return new Set([
    'atk',
    'atk%',
    'anomalyProficiency',
    'dmgBonus%',
    'disorderDmgBonus%',
    `${element}DmgBonus%`,
    'defReduction%',
    'defIgnore%',
    'resReduction%',
    `${element}ResReduction%`,
    'resIgnore%',
    `${element}ResIgnore%`,
  ]);
}

function swapForDisorderBuffs(oldAllMemberBuffs) {
  const allMemberBuffs = {};

  for (const memberIdStr in oldAllMemberBuffs) {
    allMemberBuffs[memberIdStr] = {
      buffMap: oldAllMemberBuffs[memberIdStr].disorderBuffMap,
      buffSpecs: oldAllMemberBuffs[memberIdStr].disorderBuffSpecs,
    };
  }

  return allMemberBuffs;
}

function getDisorderMultiplier(element, timeLeft) {
  const floorTimeLeftMult = (element === 'fire' || element === 'ether') ? 2 : 1;
  const floorTimeLeft = Math.floor(timeLeft / 1000 * floorTimeLeftMult);

  const mult = element === 'fire'
    ? 0.5
    : element === 'electric'
      ? 1.25
      : element === 'ether'
        ? 0.625
        : 0.075;

  return 4.5 + floorTimeLeft * mult;
}

export function buildSnapshotDisorder(ctx, oldSnapshot, element, timeLeft) {
  const disorderMultiplier = getDisorderMultiplier(element, timeLeft);
  const allMemberBuffs = swapForDisorderBuffs(oldSnapshot.unresolved.allMemberBuffs);

  return {
    key: 'system:disorder',
    name: 'disorder',
    type: 'anomaly',
    damageType: 'disorder',
    ownerId: 'system',
    onFieldId: ctx.states.onFieldId,
    runtime: ctx.states.runtime,
    unresolved: {
      ...oldSnapshot.unresolved,
      memo: {},
      allMemberBuffs,
      formula: (statMap) => damageFormula(statMap, element, disorderMultiplier),
      usedAttrs: getUsedAttrs(element),
    },
  };
}
