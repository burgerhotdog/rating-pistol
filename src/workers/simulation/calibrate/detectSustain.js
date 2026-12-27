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

export function detectSustain(gameId, runEquipMap) {
  const { totals: baseline } = runEquipMap({});
  const healingStats = [];
  const shieldStats = [];

  const tryStat = (stat, value) => {
    const { totals } = runEquipMap({ [stat]: value });
    if (totals.healing > baseline.healing) healingStats.push(stat);
    if (totals.shield > baseline.shield) shieldStats.push(stat);
  };

  tryEveryStat(gameId, tryStat);

  return {
    ...(healingStats.length && { healing: healingStats }),
    ...(shieldStats.length && { shield: shieldStats }),
  };
}
