const MAX_OFF_TUNE = 36;

export function getOffTuneBuildupRate(ctx) {
  let offTuneBuildupRate = 1;

  if (ctx.hasRule('mornye_offTuneBuildupRate')) {
    offTuneBuildupRate += 0.5;
  }

  if (ctx.hasRule('lucielle_offTuneBuildupRate')) {
    offTuneBuildupRate += 0.5;
  }

  return offTuneBuildupRate;
}

export function applyOffTuneBuildup(ctx, action) {
  const tuneState = ctx.states.tune;
  if (tuneState.offTuneCooldown || tuneState.offTune === MAX_OFF_TUNE) return;

  const offTuneBuildup = action?.damage?.offTuneBuildup;
  if (!offTuneBuildup) return;

  const buildup = offTuneBuildup * getOffTuneBuildupRate(ctx);

  tuneState.offTune = Math.min(MAX_OFF_TUNE, tuneState.offTune + buildup);
}
