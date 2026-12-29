import { runDamageFormula } from './damageFormula';
import { runTuneFormula } from './tuneFormula';
import { runHealingFormula } from './healingFormula';
import { runShieldFormula } from './shieldFormula';
import { runLunarFormula } from './lunarFormula';
import { runStellarFormula } from './stellarFormula';
import { runNegativeStatusFormula } from './negativeStatusFormula';

export function runFormula(gameId, part, action, statMap, stellarConductRxnMult) {
  if (part === 'healing') {
    return runHealingFormula(action, statMap);
  }

  if (part === 'shield') {
    return runShieldFormula(action, statMap);
  }

  if (action.damage.true) {
    return action.damage.compressed.flat * (action.times ?? 1);
  }

  const damageType = action.damage.type;

  if (
    damageType === 'lunarCharged' ||
    damageType === 'lunarBloom' ||
    damageType === 'lunarCrystallize'
  ) {
    return runLunarFormula(action, statMap);
  }

  if (
    damageType === 'stellarConduct' ||
    damageType === 'stellarSwirl'
  ) {
    return runStellarFormula(action, statMap, stellarConductRxnMult);
  }

  if (action.damage.attr === 'statusAmp') {
    return runNegativeStatusFormula(action, statMap);
  }

  if (action.damage.attr === 'tuneAmp') {
    const { type, element, compressed } = action.damage;
    const { tuneAmp } = compressed.mvs;

    return runTuneFormula(statMap, tuneAmp, element, type === 'tuneConcord');
  }

  return runDamageFormula(gameId, action, statMap);
};
