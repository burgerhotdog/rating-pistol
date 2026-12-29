import { getAttr } from '@/utils';
import { computeBase } from './computeBase';

export function runHealingFormula(action, statMap) {
  const { healing, times = 1 } = action;
  const { compressed } = healing;

  let healingValue = computeBase('healing', compressed, statMap);

  if (!healing.true) {
    healingValue *= 1 + getAttr('healingBonus%', statMap);
  }

  return healingValue * times;
}
