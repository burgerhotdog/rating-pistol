import { CHARACTER } from '@/data';

export function handleRestoreEnergy(ctx, action) {
  if (!Object.hasOwn(action, 'restoreEnergy')) return;

  const { gameId } = ctx.cache;
  const { onFieldId, runtime, energy: energyStore } = ctx.states;
  const { targets, flat = 0 } = action.restoreEnergy;

  for (const target of targets) {
    const targetId = target === '$onField' ? onFieldId : target;

    if (!Object.hasOwn(CHARACTER[gameId][targetId], 'energy')) continue;

    const maxEnergy = CHARACTER[gameId][targetId].energy;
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
}
