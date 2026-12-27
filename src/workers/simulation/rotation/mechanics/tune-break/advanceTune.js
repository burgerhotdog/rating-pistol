export function getTuneBoundary(ctx) {
  const { shiftingTimeLeft, interferedTimeLeft } = ctx.states.tune;

  return Math.min(
    shiftingTimeLeft > 0 ? shiftingTimeLeft : Infinity,
    interferedTimeLeft > 0 ? interferedTimeLeft : Infinity,
  );
}

export function advanceTuneTimers(ctx, elapsed) {
  const tuneState = ctx.states.tune;

  if (tuneState.offTuneCooldown) {
    tuneState.offTuneCooldown = Math.max(0, tuneState.offTuneCooldown - elapsed);
  }

  if (tuneState.shiftingTimeLeft) {
    tuneState.shiftingTimeLeft = Math.max(0, tuneState.shiftingTimeLeft - elapsed);

    if (!tuneState.shiftingTimeLeft) {
      tuneState.shifting = null;
    }
  }

  if (tuneState.interferedTimeLeft) {
    tuneState.interferedTimeLeft = Math.max(0, tuneState.interferedTimeLeft - elapsed);

    if (!tuneState.interferedTimeLeft) {
      tuneState.interfered = null;
      tuneState.interferedStacks = 0;
    }
  }
}
