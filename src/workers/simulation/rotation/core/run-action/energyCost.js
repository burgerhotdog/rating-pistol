export function notEnoughEnergy(ctx, action) {
  if (!Object.hasOwn(action, 'energyCost')) return;

  const currentEnergy = ctx.states.energy[action.ownerId];

  if (currentEnergy < action.energyCost) return true;

  ctx.states.energy[action.ownerId] = currentEnergy - action.energyCost;
}
