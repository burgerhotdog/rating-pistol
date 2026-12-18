import { MAINSTAT, SUBSTAT, MISC, WW } from '@/data';
import { buildEquipMap } from '@/utils';
import { getUsefulStats } from './skippable';

const ROLLS_PER_SLOT = 6;   // 1 initial roll + 5 upgrades
const UPGRADE_BUDGET = 25;
const EPS = 1e-9;

function getCostPattern(id) {
  if (id === 1409 || id === 1212) {
    return [4, 4, 1, 1, 1];
  }

  return [4, 3, 3, 1, 1];
}

// Trial builds (used to fill in teammates without a saved build) pre-seed
// this many rolls of every substat before running the normal greedy search.
const TRIAL_SEED_PER_STAT = 2;
const TRIAL_SEED_PER_STAT_WW = 1;

function erRollsNeeded(gameId, equipMap, requiredEquipEr) {
  const needed = requiredEquipEr - (equipMap[MISC[gameId].energyAttr] ?? 0);
  if (needed <= EPS) return 0;
  return Math.ceil(needed / SUBSTAT[gameId][MISC[gameId].energyAttr].value - EPS);
}

// Returns every ER allocation worth trying for this combo.
// feasible=false => requirement can't be met; plans holds the best-effort allocation.
function getErPlans(gameId, equipMap, requiredEquipEr, mainstatIds) {
  const rolls = erRollsNeeded(gameId, equipMap, requiredEquipEr);
  if (rolls === 0) return { feasible: true, plans: [{ rolls: 0, slots: 0 }] };

  if (gameId === WW) {
    // WW model: max 5 rolls per stat, no per-equip structure
    return rolls <= 5
      ? { feasible: true, plans: [{ rolls, slots: 0 }] }
      : { feasible: false, plans: [{ rolls: 5, slots: 0 }] };
  }

  const eligible = mainstatIds.filter((id) => id !== MISC[gameId].energyAttr).length;
  const minSlots = Math.ceil(rolls / ROLLS_PER_SLOT);

  if (minSlots > eligible) {
    return {
      feasible: false,
      plans: [{ rolls: eligible * ROLLS_PER_SLOT, slots: eligible }],
    };
  }

  const plans = [];
  for (let slots = minSlots; slots <= Math.min(eligible, rolls); slots++) {
    plans.push({ rolls, slots });
  }
  return { feasible: true, plans };
}

const FLAT_STAT_BY_COST = {
  4: { mainstatSubId: 'atk', mainstatSubValue: 150 },
  3: { mainstatSubId: 'atk', mainstatSubValue: 100 },
  1: { mainstatSubId: 'hp', mainstatSubValue: 2280 },
};

const toEquip = (gameId, index, mainstatId, substats = []) => ({
  mainstatId,
  mainstatValue: MAINSTAT[gameId][index][mainstatId].value,
  substats: substats.map((id) => ({
    id,
    value: SUBSTAT[gameId][id].value,
  })),
});

const toEquipWW = (cost, mainstatId, substats = []) => ({
  cost,
  mainstatId,
  mainstatValue: MAINSTAT[WW][cost][mainstatId].value,
  ...FLAT_STAT_BY_COST[cost],
  substats: substats.map((id) => ({
    id,
    value: SUBSTAT[WW][id].value,
  })),
});

function greedyFillSubstats(
  gameId, equipMap, runEquipMap, usefulStats, mainstatIds,
  erRolls = 0, erSlots = 0, seedPerStat = 0, maxRollsPerStat = Infinity,
) {
  const substatPool = Object.keys(SUBSTAT[gameId]).filter((stat) => usefulStats.has(stat));
  const substatsByEquip = mainstatIds.map(() => new Set());
  const rollCounts = {};
  let stage1Steps = 20;
  let stage2Steps = UPGRADE_BUDGET;

  // NEW: preload ER onto the first `erSlots` equips that aren't ER mainstat
  if (erRolls > 0) {
    const eligibleIdx = mainstatIds
      .map((id, i) => (id !== MISC[gameId].energyAttr ? i : -1))
      .filter((i) => i >= 0);

    for (let k = 0; k < erSlots; k++) substatsByEquip[eligibleIdx[k]].add(MISC[gameId].energyAttr);

    const upgrades = erRolls - erSlots;
    equipMap = {
      ...equipMap,
      [MISC[gameId].energyAttr]: (equipMap[MISC[gameId].energyAttr] ?? 0) + erRolls * SUBSTAT[gameId][MISC[gameId].energyAttr].value,
    };
    rollCounts[MISC[gameId].energyAttr] = upgrades;
    stage1Steps -= erSlots;
    stage2Steps -= upgrades;
  }

  // Trial builds: pre-fill `seedPerStat` rolls of every substat, spread across
  // the least-loaded eligible equips, before running the normal greedy search.
  if (seedPerStat > 0) {
    for (const stat of Object.keys(SUBSTAT[gameId])) {
      const eligibleIdx = mainstatIds
        .map((_, i) => i)
        .filter((i) => mainstatIds[i] !== stat && !substatsByEquip[i].has(stat) && substatsByEquip[i].size < 4)
        .sort((a, b) => substatsByEquip[a].size - substatsByEquip[b].size);

      for (const equipIndex of eligibleIdx.slice(0, seedPerStat)) {
        substatsByEquip[equipIndex].add(stat);
        equipMap = {
          ...equipMap,
          [stat]: (equipMap[stat] ?? 0) + SUBSTAT[gameId][stat].value,
        };
        stage1Steps--;
      }
    }
  }

  let finalResult = runEquipMap(equipMap);

  // Stage 1: add 4 unique substats to each artifact.
  for (let step = 0; step < stage1Steps; step++) {
    let bestResult = finalResult;
    let bestStat;
    let bestEquip;

    for (const stat of substatPool) {
      for (let equipIndex = 0; equipIndex < mainstatIds.length; equipIndex++) {
        if (
          mainstatIds[equipIndex] === stat ||
          substatsByEquip[equipIndex].size >= 4 ||
          substatsByEquip[equipIndex].has(stat)
        ) continue;

        const trialEquipMap = {
          ...equipMap,
          [stat]: (equipMap[stat] ?? 0) + SUBSTAT[gameId][stat].value,
        };

        const result = runEquipMap(trialEquipMap);

        if (result.score > bestResult.score) {
          bestResult = result;
          bestStat = stat;
          bestEquip = equipIndex;
        }
      }
    }

    if (!bestStat) break;

    equipMap = {
      ...equipMap,
      [bestStat]: (equipMap[bestStat] ?? 0) + SUBSTAT[gameId][bestStat].value,
    };

    substatsByEquip[bestEquip].add(bestStat);
    finalResult = bestResult;
  }

  // Stage 2: add up to 5 upgrade rolls for each existing substat, capped per
  // artifact at `maxRollsPerStat` total rolls (1 initial + upgrades) so the
  // search can't realistically stack an unrealistic number of rolls onto a
  // single substat on a single piece. ER keeps the uncapped 5-roll budget
  // since it's a hard rotation requirement rather than a realism concern.
  const energyAttr = MISC[gameId].energyAttr;
  const maxUpgradesPerEquip = Math.max(0, Math.min(5, maxRollsPerStat - 1));
  const maxUpgrades = Object.fromEntries(
    substatPool.map((stat) => [
      stat,
      (stat === energyAttr ? 5 : maxUpgradesPerEquip) * substatsByEquip.filter((substats) => substats.has(stat)).length,
    ]),
  );

  for (let step = 0; step < stage2Steps; step++) {
    let bestResult = finalResult;
    let bestStat;

    for (const stat of substatPool) {
      if ((rollCounts[stat] ?? 0) >= maxUpgrades[stat]) continue;

      const trialEquipMap = {
        ...equipMap,
        [stat]: (equipMap[stat] ?? 0) + SUBSTAT[gameId][stat].value,
      };

      const result = runEquipMap(trialEquipMap);

      if (result.score > bestResult.score) {
        bestResult = result;
        bestStat = stat;
      }
    }

    if (!bestStat) {
      console.log('greedy stuck');
      break;
    }

    equipMap = {
      ...equipMap,
      [bestStat]: (equipMap[bestStat] ?? 0) + SUBSTAT[gameId][bestStat].value,
    };

    rollCounts[bestStat] = (rollCounts[bestStat] ?? 0) + 1;
    finalResult = bestResult;
  }

  return seedPerStat > 0 ? { ...finalResult, equipMap } : finalResult;
}

function greedyFillSubstatsWW(equipMap, runEquipMap, usefulStats, erRolls = 0, seedPerStat = 0) {
  const substatPool = Object.keys(SUBSTAT[WW]);
  const counts = {};
  let steps = 25;

  if (erRolls > 0) {
    equipMap = {
      ...equipMap,
      [MISC[WW].energyAttr]: (equipMap[MISC[WW].energyAttr] ?? 0) + erRolls * SUBSTAT[WW][MISC[WW].energyAttr].value,
    };
    counts[MISC[WW].energyAttr] = erRolls;
    steps -= erRolls;
  }

  // Trial builds: pre-fill one roll of every substat before the normal greedy search.
  if (seedPerStat > 0) {
    for (const statId of substatPool) {
      const placeCount = Math.min(seedPerStat, 5 - (counts[statId] ?? 0));
      if (placeCount <= 0) continue;

      equipMap = {
        ...equipMap,
        [statId]: (equipMap[statId] ?? 0) + placeCount * SUBSTAT[WW][statId].value,
      };
      counts[statId] = (counts[statId] ?? 0) + placeCount;
      steps -= placeCount;
    }
  }

  let finalResult = runEquipMap(equipMap);

  for (let step = 0; step < steps; step++) {
    let bestResult = finalResult;
    let bestSubstat;

    for (const statId of substatPool) {
      if ((counts[statId] ?? 0) >= 5) continue;
      if (!usefulStats.has(statId)) continue;

      const trialEquipMap = {
        ...equipMap,
        [statId]: (equipMap[statId] ?? 0) + SUBSTAT[WW][statId].value,
      };

      const result = runEquipMap(trialEquipMap);

      if (result.score > bestResult.score) {
        bestResult = result;
        bestSubstat = statId;
      }
    }

    if (!bestSubstat) break;

    equipMap = {
      ...equipMap,
      [bestSubstat]: (equipMap[bestSubstat] ?? 0) + SUBSTAT[WW][bestSubstat].value,
    };

    counts[bestSubstat] = (counts[bestSubstat] ?? 0) + 1;
    finalResult = bestResult;
  }

  return seedPerStat > 0 ? { ...finalResult, equipMap } : finalResult;
}

function getMainstatCombos(optionsPerSlot) {
  const combos = [];
  const idxs = new Array(optionsPerSlot.length).fill(0);

  while (true) {
    combos.push(optionsPerSlot.map((opts, i) => opts[idxs[i]]));

    let pos = idxs.length - 1;

    while (pos >= 0) {
      idxs[pos]++;

      if (idxs[pos] < optionsPerSlot[pos].length) break;

      idxs[pos] = 0;
      pos--;
    }

    if (pos < 0) break;
  }

  return combos;
}

function getOptionsPerSlot(gameId, evalId, usefulStats) {
  if (gameId !== WW) {
    return MAINSTAT[gameId].map((mainstatLookup) => {
      const allOptions = Object.keys(mainstatLookup);
      const usefulOptions = allOptions.filter((stat) => usefulStats.has(stat));
      return usefulOptions.length > 0 ? usefulOptions : allOptions;
    });
  }

  const costPattern = getCostPattern(evalId);
  return costPattern.map((cost) => {
    const allOptions = Object.keys(MAINSTAT[WW][cost]);
    const usefulOptions = allOptions.filter((stat) => usefulStats.has(stat));
    return usefulOptions.length > 0 ? usefulOptions : allOptions;
  });
}

export function getCeil(gameId, runEquipMap, currId, requiredEquipEr = 0, maxRollsPerStat = Infinity) {
  const usefulStats = getUsefulStats(gameId, runEquipMap);

  // Never skip ER when it's required.
  // (If buildSkippable returns a cached object, copy it before mutating.)
  if (requiredEquipEr > 0) {
    usefulStats.add(MISC[gameId].energyAttr);
  }

  const costPattern = getCostPattern(currId);
  const optionsPerSlot = getOptionsPerSlot(gameId, currId, usefulStats);

  const makeEquipMap = (combo) =>
    buildEquipMap(
      gameId === WW
        ? costPattern.map((cost, i) => toEquipWW(cost, combo[i]))
        : combo.map((mainstatId, i) => toEquip(gameId, i, mainstatId)),
      true,
    );

  const combos = getMainstatCombos(optionsPerSlot).map((combo) => {
    const equipMap = makeEquipMap(combo);
    return {
      combo,
      equipMap,
      score: runEquipMap(equipMap).score,
      hasEr: combo.includes(MISC[gameId].energyAttr),
    };
  });
  const targets = requiredEquipEr > 0 ? [requiredEquipEr, 0] : [0];
  let best = null;
  let fullRequirementFeasible = requiredEquipEr <= 0;

  for (const target of targets) {
    const feasibleCombos = combos
      .filter(({ combo, equipMap }) => getErPlans(gameId, equipMap, target, combo).feasible)
      .sort((a, b) => b.score - a.score);

    if (target > 0 && feasibleCombos.length > 0) fullRequirementFeasible = true;

    const erCombos = feasibleCombos.filter(({ hasEr }) => hasEr);
    const others = feasibleCombos.filter(({ hasEr }) => !hasEr);
    const shortlist = [...erCombos.slice(0, 5), ...others.slice(0, 5)];

    for (const { combo, equipMap } of shortlist) {
      const { plans } = getErPlans(gameId, equipMap, target, combo);

      for (const { rolls, slots } of plans) {
        const result = gameId === WW
          ? greedyFillSubstatsWW(equipMap, runEquipMap, usefulStats, rolls)
          : greedyFillSubstats(gameId, equipMap, runEquipMap, usefulStats, combo, rolls, slots, 0, maxRollsPerStat);

        if (!best || result.score > best.score) best = result;
      }
    }
  }

  if (!fullRequirementFeasible) {
    console.log(`getCeil: could not reach required ER (${requiredEquipEr}) for ${currId}; using unconstrained ER`);
  }

  return best ?? { fullScore: 0, score: 0 };
}

// Generates a one-shot "realistic optimal" build for teammates without a
// saved build. Reuses the ceiling's mainstat search and greedy substat fill,
// but pre-seeds every substat before upgrading, and doesn't search for an
// exact ER allocation (ER substats compete for seed/upgrade slots like any
// other stat, since the score already reflects the energy penalty).
export function getTrialBuild(gameId, runEquipMap, currId) {
  const usefulStats = getUsefulStats(gameId, runEquipMap);

  const costPattern = getCostPattern(currId);
  const optionsPerSlot = getOptionsPerSlot(gameId, currId, usefulStats);

  const makeEquipMap = (combo) =>
    buildEquipMap(
      gameId === WW
        ? costPattern.map((cost, i) => toEquipWW(cost, combo[i]))
        : combo.map((mainstatId, i) => toEquip(gameId, i, mainstatId)),
      true,
    );

  let bestCombo = null;
  let bestComboScore = -Infinity;

  for (const combo of getMainstatCombos(optionsPerSlot)) {
    const score = runEquipMap(makeEquipMap(combo)).score;

    if (score > bestComboScore) {
      bestComboScore = score;
      bestCombo = combo;
    }
  }

  const equipMap = makeEquipMap(bestCombo);

  const result = gameId === WW
    ? greedyFillSubstatsWW(equipMap, runEquipMap, usefulStats, 0, TRIAL_SEED_PER_STAT_WW)
    : greedyFillSubstats(gameId, equipMap, runEquipMap, usefulStats, bestCombo, 0, 0, TRIAL_SEED_PER_STAT);

  return result.equipMap;
}
