import { CHARACTER } from '@/data';

export function handleRestoreEnergy(ctx, action) {
  if (!Object.hasOwn(action, 'restoreEnergy')) return;

  const { targets, flat = 0 } = action.restoreEnergy;

  for (const target of targets) {
    const targetId = target === '$onField' ? ctx.states.onFieldId : target;

    const limit = CHARACTER[ctx.cache.gameId][targetId].energy;
    if (!limit) continue;

    const prev = ctx.states.energy[targetId];
    ctx.states.energy[targetId] = Math.max(0, Math.min(limit, prev + flat));

    if (ctx.saveSnapshots) {
      const memberBonusEnergy = ctx.bonusEnergy[targetId];
      memberBonusEnergy.flat += flat;
    }
  }
}
