import { ZZZ } from '@/data';
import { getAttr } from '@/utils';
import { getDefMult, getResMult } from '../../formula';

const ANOMALY_MULTIPLIER = {
  burn: 0.5,
  shock: 1.25,
  corruption: 0.625,
  shatter: 5,
  assault: 7.13,
};

function damageFormula(statMap, anomalyType, element) {
  const anomalyBaseDmg = ANOMALY_MULTIPLIER[anomalyType] * getAttr('atk', statMap);
  const anomalyProficiencyMult = getAttr('anomalyProficiency', statMap) * 0.01;
  const anomalyLevelMult = 1 + (1 / 59) * (60 - 1);

  const dmgBonusMult = (
    1 +
    getAttr('dmgBonus%', statMap) +
    getAttr(`${anomalyType}DmgBonus%`, statMap) +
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

function getUsedAttrs(type, element) {
  return new Set([
    'atk',
    'atk%',
    'anomalyProficiency',
    'dmgBonus%',
    `${type}DmgBonus%`,
    `${element}DmgBonus%`,
    'defReduction%',
    'defIgnore%',
    'resReduction%',
    `${element}ResReduction%`,
    'resIgnore%',
    `${element}ResIgnore%`,
  ]);
}

export function buildSnapshot(ctx, type, element, ratio) {
  const specSourceBuffMap = ctx.specId
    ? ctx.getBuffMap({ memberId: ctx.specId, ignoreSpecs: true }).buffMap
    : null;

  const allMemberBuffs = {};
  for (const memberIdStr in ratio) {
    const memberId = Number(memberIdStr);
    const { buffMap, buffSpecs } = ctx.getBuffMap({ memberId, action: { damage: { type, element } } });
    const { buffMap: disorderBuffMap, buffSpecs: disorderBuffSpecs } = ctx.getBuffMap({ memberId, action: { damage: { type: 'disorder', element } } });

    allMemberBuffs[memberId] = { buffMap, buffSpecs, disorderBuffMap, disorderBuffSpecs };
  }

  const snapshot = {
    key: `system:${type}`,
    name: type,
    type: 'anomaly',
    damageType: type,
    ownerId: 'system',
    onFieldId: ctx.states.onFieldId,
    runtime: ctx.states.runtime,
    unresolved: {
      elevation: true,
      ratio,
      memo: {},
      allMemberBuffs,
      specSourceBuffMap,
      scale: 1,
      part: 'damage',
      formula: (statMap) => damageFormula(statMap, type, element),
      usedAttrs: getUsedAttrs(type, element),
    },
  };

  return snapshot;
}
