export function getTuneBoundary(ctx) {
  const { shiftingTimeLeft, interferedTimeLeft, interferedCooldown } = ctx.states.tune;

  return Math.min(
    shiftingTimeLeft > 0 ? shiftingTimeLeft : Infinity,
    interferedTimeLeft > 0 ? interferedTimeLeft : Infinity,
    interferedCooldown > 0 ? interferedCooldown : Infinity,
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
      tuneState.resetInterfered();
    }
  }

  if (tuneState.interferedCooldown) {
    tuneState.interferedCooldown = Math.max(0, tuneState.interferedCooldown - elapsed);
  }
}
