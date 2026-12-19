import { mean } from 'simple-statistics';
import { MISC, SUBSTAT } from '@/data';
import { buildSkippable, getMainstatConfigKey, sumSubstatRolls } from '@/utils';
import { createEvaluateEquipMap } from '../evaluateEquipMap';
import { createAdvanceTrial } from './advance';

const NUM_TRIALS = 250;
const NUM_DAYS = 61;

self.onmessage = ({ data }) => {
  const { cache, equipMaps, currId, calibration } = data;
  const { gameId } = cache;

  const evaluateEquipMap = createEvaluateEquipMap(cache, equipMaps, currId, calibration);

  const baselineResults = evaluateEquipMap();
  const trials = Array.from({ length: NUM_TRIALS }, () => ({
    equipList: new Array(MISC[gameId].maxEquips).fill(null),
    results: baselineResults,
  }));

  const skippable = buildSkippable(gameId, baselineResults.score, evaluateEquipMap);
  const advanceTrial = createAdvanceTrial(cache, evaluateEquipMap, currId, skippable);
  for (let day = 1; day <= NUM_DAYS; day++) {
    for (const trial of trials) advanceTrial(trial);
    self.postMessage({
      type: 'progress',
      day,
      score: mean(trials.map(({ results }) => results.score)),
      dps: mean(trials.map(({ results }) => results.rates.damage)),
    });
  }

  const equipListConfigs = {};
  const substatKeys = Object.keys(SUBSTAT[gameId]);
  const initConfig = () => ({
    trialCount: 0,
    substatRolls: Object.fromEntries(substatKeys.map((stat) => [stat, []])),
  });

  for (const trial of trials) {
    const configKey = getMainstatConfigKey(gameId, trial.equipList);
    const config = equipListConfigs[configKey] ??= initConfig();

    config.trialCount++;
    const substatRolls = sumSubstatRolls(gameId, trial.equipList, true);
    for (const stat in config.substatRolls) {
      const rolls = config.substatRolls[stat];
      rolls.push(substatRolls[stat] ?? 0);
    }
  }

  self.postMessage({ type: 'equipListConfigs', equipListConfigs });
};
