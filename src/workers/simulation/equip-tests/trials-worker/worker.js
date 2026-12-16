import { mean } from 'simple-statistics';
import { MISC, SUBSTAT } from '@/data';
import { buildSkippable, getMainstatConfigKey, sumSubstatRolls } from '@/utils';
import { createEvaluateEquipMap } from '../evaluateEquipMap';
import { createAdvanceTrial } from './advance';

const NUM_TRIALS = 125;
const NUM_DAYS = 30;

let cache;
let gameId;
let evaluateEquipMap;
let trials;

function initTrials() {
  const { maxEquips } = MISC[cache.gameId];
  const results = evaluateEquipMap();

  return Array.from({ length: NUM_TRIALS }, () => ({
    equipList: new Array(maxEquips).fill(null),
    results,
  }));
}

function runTrials(currId) {
  const { score } = evaluateEquipMap();
  const skippable = buildSkippable(gameId, score, evaluateEquipMap);
  const advanceTrial = createAdvanceTrial(cache, evaluateEquipMap, currId, skippable);

  for (let day = 1; day <= NUM_DAYS; day++) {
    for (const trial of trials) {
      advanceTrial(trial);
    }

    self.postMessage({
      type: 'progress',
      day,
      score: mean(trials.map(({ results }) => results.score)),
      dps: mean(trials.map(({ results }) => results.dps)),
    });
  }
}

function reportEquipListConfigs() {
  const substatKeys = Object.keys(SUBSTAT[gameId]);

  const initConfig = () => ({
    trialCount: 0,
    substatRolls: Object.fromEntries(
      substatKeys.map((stat) => [stat, []])
    ),
  });

  const equipListConfigs = {};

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
}

self.onmessage = ({ data }) => {
  const { equipMaps, currId, calibration } = data;

  cache = data.cache;
  gameId = cache.gameId;
  evaluateEquipMap = createEvaluateEquipMap(cache, equipMaps, currId, calibration);
  trials = initTrials();

  runTrials(currId);

  reportEquipListConfigs();
};
