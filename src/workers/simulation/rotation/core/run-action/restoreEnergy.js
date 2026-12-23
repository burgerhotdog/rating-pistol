import { CHARACTER, WW } from '@/data';
import { toStatMap, getEnergyLevel } from '@/utils';

export function handleRestoreEnergy(ctx, action) {
  if (!Object.hasOwn(action, 'restoreEnergy')) return;

  const { gameId } = ctx.cache;
  const { onFieldId, runtime, energy: energyStore } = ctx.states;
  const { targets, mv, flat } = action.restoreEnergy;

  if (gameId === WW) {
    if (
      action.ownerId === 1603 &&
      (action.category === 'normalAttack' || action.category === 'resonanceSkill') &&
      ctx.hasRule('camellya_buddingNoRestoreEnergy')
    ) return;
  }

  const isCamellyaPistils = (
    gameId === WW &&
    action.ownerId === 1603 &&
    (action.category === 'normalAttack' || action.category === 'resonanceSkill') &&
    ctx.hasRule('camellya_pistilsMoreRestoreEnergy')
  );

  const handleTarget = (targetId) => {
    if (!Object.hasOwn(CHARACTER[gameId][targetId], 'energy')) return;

    const maxEnergy = CHARACTER[gameId][targetId].energy;

    if (flat) {
      const prev = energyStore[targetId];
      energyStore[targetId] = Math.max(0, Math.min(maxEnergy, prev + flat));

      if (ctx.saveSnapshots) {
        ctx.energyRecord[targetId].push({
          runtime,
          type: 'flat',
          value: flat,
        });
      }
    }

    if (mv) {
      const adjustedMv = isCamellyaPistils ? mv * 1.5 : mv;
      const prev = energyStore[targetId];

      const { buffMap } = ctx.getBuffMap({ memberId: targetId, resolveNow: true });
      const statMap = toStatMap(gameId, ctx.buildMaps[targetId], buffMap);
      const energyRate = getEnergyLevel(gameId, statMap);

      energyStore[targetId] = Math.min(maxEnergy, prev + adjustedMv * energyRate);

      if (ctx.saveSnapshots) {
        ctx.energyRecord[targetId].push({
          runtime,
          type: 'mv',
          value: adjustedMv,
          energyRate,
        });
      }

      if (gameId === WW) {
        for (const memberId of ctx.cache.memberIds) {
          if (memberId === targetId) continue;
          if (!Object.hasOwn(CHARACTER[WW][memberId], 'energy')) continue;
          const offFieldMaxEnergy = CHARACTER[gameId][memberId].energy;

          const { buffMap } = ctx.getBuffMap({ memberId, resolveNow: true });
          const statMap = toStatMap(gameId, ctx.buildMaps[memberId], buffMap);
          const energyRate = getEnergyLevel(gameId, statMap);

          energyStore[memberId] = Math.min(offFieldMaxEnergy, energyStore[memberId] + 0.5 * adjustedMv * energyRate);

          if (ctx.saveSnapshots) {
            ctx.energyRecord[memberId].push({
              runtime,
              type: 'mv',
              value: 0.5 * adjustedMv,
              energyRate,
            });
          }
        }
      }
    }
  };

  switch (targets) {
    case undefined:
      handleTarget(action.ownerId);
      break;

    case '$team':
      for (const memberId of ctx.cache.memberIds) {
        handleTarget(memberId);
      }
      break;

    case '$ally':
      for (const memberId of ctx.cache.memberIds) {
        if (memberId === action.ownerId) continue;
        handleTarget(memberId);
      }
      break;

    case '$onField':
      handleTarget(onFieldId);
      break;
  }
}
