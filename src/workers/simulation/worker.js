import { CHARACTER } from '@/data';
import { buildCache } from './cache';
import { getRotationOrder } from './rotation-order';
import { calibrate, getTrialBuild } from './calibrate';
import { benchmarkSkillLevels } from './skill-level-tests';
import { runEquipTests } from './equip-tests';
import { createEvaluateEquipMap } from './equip-tests/evaluateEquipMap';

function resolveEquipMaps(cache, allowBlank = false) {
  const equipMaps = {};

  for (const member of Object.values(cache.member)) {
    if (member.equipList) {
      equipMaps[member.id] = member.equipMap;
      continue;
    }

    if (allowBlank) {
      equipMaps[member.id] = {};
      continue;
    }

    const trialEquipMaps = resolveEquipMaps(cache, true);
    const runEquipMap = createEvaluateEquipMap(cache, trialEquipMaps, member.id);

    equipMaps[member.id] = getTrialBuild(cache.gameId, runEquipMap, member.id);
  }

  return equipMaps;
}

function findBenchmark(scoreProgression, dpsProgression) {
  let benchmarkDay = 0;
  let benchmarkScore = scoreProgression[0].mean;
  let previousImprovement = null;
  let increaseCount = 0;

  while (benchmarkDay < 60) {
    const nextDps = scoreProgression[benchmarkDay + 1].mean;
    const improvement = nextDps / benchmarkScore - 1;

    if (previousImprovement !== null && improvement >= previousImprovement) {
      increaseCount++;
    }

    if (improvement < 0.001) break;
    if (improvement < 0.01 && increaseCount >= 3) break;

    previousImprovement = improvement;
    benchmarkDay++;
    benchmarkScore = nextDps;
  }

  const benchmarkDps = dpsProgression[benchmarkDay]?.mean ?? dpsProgression.at(-1)?.mean;

  return { benchmarkDay, benchmarkScore, benchmarkDps };
}

self.onmessage = async ({ data }) => {
  const rawCache = buildCache(data);

  const { charId } = rawCache;
  self.postMessage({
    memberIds: rawCache.memberIds,
    userMember: rawCache.member[charId],
  });

  const equipMaps = resolveEquipMaps(rawCache);

  const {
    rotationOrder,
    snapshots: userSnapshots,
    dps: userDps,
    equipEnergyReqs,
  } = getRotationOrder(rawCache, equipMaps);

  console.table(Object.fromEntries(
    rawCache.memberIds.map((id) => [
      CHARACTER[rawCache.gameId][id].name,
      { equipEnergyRequirement: (equipEnergyReqs[id] * 100).toFixed(1) },
    ]),
  ));

  self.postMessage({ rotationOrder, userSnapshots, userDps });

  const cache = {
    ...rawCache,
    ...(rotationOrder.length === 5 ? { rotationOrder } : { memberIds: rotationOrder }),
  };

  self.postMessage({ labContext: { cache, equipMaps } });

  const { calibration, scoreCeiling, dpsCeiling } = calibrate(cache, equipMaps, charId, equipEnergyReqs);
  self.postMessage({ scoreCeiling, dpsCeiling });

  const { benchmarkLevels, benchmarkLevelsSource } = benchmarkSkillLevels(cache, equipMaps, charId, userDps);
  self.postMessage({ benchmarkLevels, benchmarkLevelsSource });

  const {
    scoreProgression,
    dpsProgression,
    equipListConfigs,
    extraSubstats,
    extraSubstatsControl,
    userScore,
  } = await runEquipTests(cache, equipMaps, charId, calibration);
  self.postMessage({
    scoreProgression,
    equipListConfigs,
    extraSubstats,
    extraSubstatsControl,
    userScore,
  });

  const { benchmarkDay, benchmarkScore, benchmarkDps } = findBenchmark(scoreProgression, dpsProgression);
  self.postMessage({ benchmarkDay, benchmarkScore, benchmarkDps });

  self.postMessage({ status: 'done' });
};
