export function handleRestoreEnergy(ctx, action) {
  if (!Object.hasOwn(action, 'restoreEnergy')) return;

  const { targets, flat = 0 } = action.restoreEnergy;

  for (const target of targets) {
    const targetId = target === '$onField' ? ctx.states.onFieldId : target;

    if (ctx.saveSnapshots) {
      const memberBonusEnergy = ctx.bonusEnergy[targetId];
      memberBonusEnergy.flat += flat;
    }
  }
}
