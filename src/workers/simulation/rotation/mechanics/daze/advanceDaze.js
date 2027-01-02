export function getDazeBoundary(ctx) {
  const { stunnedTimeLeft } = ctx.states.daze;

  return stunnedTimeLeft > 0 ? stunnedTimeLeft : Infinity;
}

export function advanceDaze(ctx, elapsed) {
  const dazeState = ctx.states.daze;
  if (!dazeState.stunned) return;

  dazeState.stunnedTimeLeft = Math.max(0, dazeState.stunnedTimeLeft - elapsed);

  if (!dazeState.stunnedTimeLeft) {
    dazeState.reset();
  }
}
