import { MAINSTAT, SUBSTAT } from '@/data';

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

export const getUsefulStats = (gameId, runEquipMap) => {
  const { score: baseScore } = runEquipMap({});
  const usefulStats = new Set();

  const tryStat = (stat, value) => {
    const { score } = runEquipMap({ [stat]: value });
    if (score > baseScore) usefulStats.add(stat);
  };

  tryEveryStat(gameId, tryStat);

  return usefulStats;
};
