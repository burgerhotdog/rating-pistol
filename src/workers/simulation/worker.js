import { linearRegression } from 'simple-statistics';
import { CHARACTER, GI } from '@/data';
import { estimateDps } from '@/utils';
import { buildCache } from './cache';
import { getRotationOrder } from './rotation-order';
import { calibrate } from './calibrate';
import { benchmarkSkillLevels } from './skill-level-tests';
import { runEquipTests, runTrials } from './equip-tests';
import { runLabTests } from './lab-tests';
import { rankTests } from './rank-tests';
import { memberTests } from './member-tests';
import { getParticleErRequirements } from './penalty/getParticleErRequirements';

async function resolveEquipMaps(cache, allowBlank = false) {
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

    const memberName = CHARACTER[cache.gameId][member.id].name;
    self.postMessage({ title: `Generating trial build for ${memberName}` });

    const trialEquipMaps = await resolveEquipMaps(cache, true);
    const { meanEquipMap } = await runTrials(cache, trialEquipMaps, member.id);

    equipMaps[member.id] = meanEquipMap;
  }

  return equipMaps;
}

const getFit = (mpsProgression, mpsCeiling) => {
  const logPoints = mpsProgression
    .slice(-5)
    .map(({ day, mean }) => [
      Math.log(day),
      Math.log(mpsCeiling - mean),
    ]);

  const { m, b } = linearRegression(logPoints);

  return { k: -m, A: Math.exp(b) };
};

function findBenchmark(scoreCeiling, scoreProgression, dpsProgression, fit) {
  let benchmarkDay = 0;
  let benchmarkScore = estimateDps(0, scoreCeiling, scoreProgression, fit);
  let previousImprovement = null;
  let increaseCount = 0;

  while (benchmarkDay < 30) {
    const nextDps = estimateDps(benchmarkDay + 1, scoreCeiling, scoreProgression, fit);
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

  const equipMaps = await resolveEquipMaps(rawCache);

  const {
    rotationOrder,
    snapshots: userSnapshots,
    bonusEnergy,
    time: userRotationTime,
    dps: userDps,
  } = getRotationOrder(rawCache, equipMaps);

  if (rawCache.gameId === GI) {
    const requirements = getParticleErRequirements(rawCache, bonusEnergy);
    console.log('Estimated ER for one burst per rotation (recorded energy only):');
    console.table(Object.fromEntries(Object.entries(requirements).map(([id, er]) => [
      CHARACTER[GI][id].name,
      {
        'Required ER (%)': (er * 100).toFixed(1) + '%',
        'Particle energy at 100% ER': bonusEnergy[id].particles,
        'Flat energy': bonusEnergy[id].flat,
      },
    ])));
  }

  self.postMessage({
    rotationOrder,
    userSnapshots,
    userRotationTime,
    userDps,
  });

  const cache = {
    ...rawCache,
    ...(rotationOrder.length === 5 ? {
      rotationOrder,
    } : {
      memberIds: rotationOrder,
    }),
  };

  const { calibration, scoreCeiling, dpsCeiling } = calibrate(cache, equipMaps, charId);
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

  const fit = getFit(scoreProgression, scoreCeiling);
  const {
    benchmarkDay,
    benchmarkScore,
    benchmarkDps,
  } = findBenchmark(scoreCeiling, scoreProgression, dpsProgression, fit);
  self.postMessage({ fit, benchmarkDay, benchmarkScore, benchmarkDps });

  const { weaponResults, setResults } = runLabTests(cache, equipMaps, bonusEnergy);
  self.postMessage({ weaponResults, setResults });

  const rankResults = rankTests(cache, equipMaps, charId);
  self.postMessage({ rankResults });

  try {
    const memberResults = await memberTests(data.team, cache, equipMaps, charId, data.builds, userDps);
    self.postMessage({ memberResults });
  } catch (error) {
    console.error('Member tests failed:', error);
    self.postMessage({ status: 'error', memberTestError: error.message });
    return;
  }

  self.postMessage({ status: 'done' });
};
