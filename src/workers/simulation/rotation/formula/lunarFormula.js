import { GI } from '@/data';
import { getAttr } from '@/utils';
import { getCritMult } from './getCritMult';
import { getResMult } from './enemyRes';

function getEmBonus(statMap) {
  const em = getAttr('elementalMastery', statMap);
  return (6 * em) / (em + 2000);
}

const computeBase = (compressed, statMap) => {
  const { mvs, hitCount } = compressed;
  const mvFlat = getAttr('damageMv', statMap);
  let mvDamageValue = 0;

  for (const attr in mvs) {
    const attrValue = getAttr(attr, statMap);
    const multiplier = mvs[attr] + mvFlat * hitCount;
    mvDamageValue += attrValue * multiplier;
  }

  const mvMultiplier = 1 + getAttr('damageMv%', statMap);
  return mvDamageValue * mvMultiplier;
};

export function runLunarFormula(action, statMap) {
  const { type, element, compressed } = action.damage;

  const rxnMultiplier = type === 'lunarCharged'
    ? 3
    : type === 'lunarBloom'
      ? 1
      : 1.6;

  const baseDamage =
    rxnMultiplier * computeBase(compressed, statMap) *
    (1 + getAttr('lunarBaseDmg%', statMap) + getAttr(`${type}BaseDmg%`, statMap)) *
    (1 + getEmBonus(statMap) + getAttr('lunarReactionBonus%', statMap) + getAttr(`${type}ReactionBonus%`, statMap)) +
    getAttr('lunarFlat', statMap) + getAttr(`${type}Flat`, statMap);

  const elevation = 1 + getAttr('elevation%', statMap);

  return (
    baseDamage *
    getCritMult(statMap) *
    getResMult(GI, element, statMap) *
    elevation
  );
}
