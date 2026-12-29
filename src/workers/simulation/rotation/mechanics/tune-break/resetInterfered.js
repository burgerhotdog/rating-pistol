export function resetInterfered(ctx) {
  const tuneState = ctx.states.tune;

  tuneState.interfered = 'null';
  tuneState.interferedTimeLeft = 0;
  tuneState.interferedStacks = 0;
  tuneState.interferedCooldown = 0;
}
