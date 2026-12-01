const electroChargedReaction = {
  reaction: 'electroCharged',
  elements: ['electro', 'hydro'],
};

export function reactElectroCharged(ctx, ownerId, action) {
  const state = ctx.states.aura.electroCharged ??= {
    reaction: 'electroCharged',
    timer: 0,
  };

  state.ownerId = ownerId;

  ctx.runEffects('reaction', { ownerId, action, reaction: electroChargedReaction });
}
