import { MAINSTAT, SUBSTAT } from '@/data';

function tryEveryStat(gameId, tryStat) {
  const tried = new Set();

  for (const mainstatDatas of Object.values(MAINSTAT[gameId])) {
    for (const { stat, value } of Object.values(mainstatDatas)) {
      if (tried.has(stat)) continue;

      tried.add(stat);
      tryStat(stat, value);
    }
  }

  for (const { stat, value } of Object.values(SUBSTAT[gameId])) {
    if (tried.has(stat)) continue;

    tried.add(stat);
    tryStat(stat, value);
  }
}

export function detectSustain(gameId, runEquipMap) {
  const { totals: baseline } = runEquipMap({});
  const healingStats = [];
  const shieldStats = [];

  const tryStat = (stat, value) => {
    const { totals } = runEquipMap({ [stat]: value });

    if (totals.healing > baseline.healing) {
      healingStats.push(stat);
    }

    if (totals.shield > baseline.shield) {
      shieldStats.push(stat);
    }
  };

  tryEveryStat(gameId, tryStat);

  return {
    ...(healingStats.length && { healing: healingStats }),
    ...(shieldStats.length && { shield: shieldStats }),
  };
}
