export function respondTuneConcord(ctx, action) {
  if (!Object.hasOwn(action, 'damage')) return;

  const tuneState = ctx.states.tune;

  if (tuneState.interfered !== 'tuneConcord') return;
  if (tuneState.interferedCooldown > 0) return;

  tuneState.interferedCooldown = 1000;

  ctx.runEffects('tuneConcord', { action });

  tuneState.interferedStacks--;

  if (tuneState.interferedStacks === 0) {
    tuneState.resetInterfered();
  }
}
