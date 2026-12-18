import { MAINSTAT, SUBSTAT } from '@/data';

function tryEveryStat(gameId, tryStat) {
  const alreadyTried = new Set();

  for (const mainstatDatas of Object.values(MAINSTAT[gameId])) {
    for (const { stat, value } of Object.values(mainstatDatas)) {
      if (alreadyTried.has(stat)) continue;
      alreadyTried.add(stat);

      if (tryStat(stat, value)) return;
    }
  }

  for (const { stat, value } of Object.values(SUBSTAT[gameId])) {
    if (alreadyTried.has(stat)) continue;
    alreadyTried.add(stat);

    if (tryStat(stat, value)) return;
  }
}

export const detectSustain = (gameId, runEquipMap) => {
  // Compare totals rather than rates: rates are adjusted for the specId's
  // own energy penalty, which can make a teammate's build-independent sustain
  // (e.g. a shield scaling off a buff gated behind specId's burst uptime)
  // look like it's being improved by specId's own equip stats.
  const baseTotals = runEquipMap({}).totals;

  let hasHealing = false;
  let hasShield = false;

  const tryStat = (stat, value) => {
    const { totals } = runEquipMap({ [stat]: value });

    if (totals.healing > baseTotals.healing) hasHealing = true;
    if (totals.shield > baseTotals.shield) hasShield = true;

    return hasHealing && hasShield;
  };

  tryEveryStat(gameId, tryStat);

  return [
    ...(hasHealing ? ['healing'] : []),
    ...(hasShield ? ['shield'] : []),
  ];
};
