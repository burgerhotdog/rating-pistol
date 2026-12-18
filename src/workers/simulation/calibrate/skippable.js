import { MAINSTAT, SUBSTAT } from '@/data';

function getSkippable(options, isStatUseful) {
  const useless = [];

  for (const { stat, value } of options) {
    if (!isStatUseful(stat, value)) {
      useless.push(stat);
    }
  }

  if (useless.length === options.length) {
    return [];
  }

  return useless;
}

function tryEveryStat(gameId, tryStat) {
  const tried = new Set();
  const iterateStatLookup = (statLookup) => {
    for (const { stat, value } of Object.values(statLookup)) {
      if (tried.has(stat)) continue;

      tryStat(stat, value);
      tried.add(stat);
    }
  };

  for (const mainstatLookup of Object.values(MAINSTAT[gameId])) {
    iterateStatLookup(mainstatLookup);
  }

  iterateStatLookup(SUBSTAT[gameId]);
}

export const buildSkippable = (gameId, runEquipMap) => {
  const { score: baseScore } = runEquipMap({});

  const isStatUseful = (stat, value) =>
    runEquipMap({ [stat]: value }).score > baseScore;

  const mainstats = {};
  for (const [key, mainstatDatas] of Object.entries(MAINSTAT[gameId])) {
    const options = Object.values(mainstatDatas);
    const skippable = getSkippable(options, isStatUseful);
    mainstats[key] = new Set(skippable);
  }

  const options = Object.values(SUBSTAT[gameId]);
  const skippable = getSkippable(options, isStatUseful);
  const substats = new Set(skippable);

  return { mainstats, substats };
};
