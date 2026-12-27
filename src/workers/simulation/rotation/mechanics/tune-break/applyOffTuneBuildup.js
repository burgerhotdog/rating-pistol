const MAX_OFF_TUNE = 36;

export function applyOffTuneBuildup(ctx, action) {
  const tuneState = ctx.states.tune;
  if (tuneState.offTuneCooldown || tuneState.offTune === MAX_OFF_TUNE) return;

  const offTuneBuildup = action?.damage?.offTuneBuildup;
  if (!offTuneBuildup) return;

  const offTuneBuildupRate = ctx.hasRule('mornye_offTuneBuildupRate') ? 1.5 : 1;
  const buildup = offTuneBuildup * offTuneBuildupRate;

  tuneState.offTune = Math.min(MAX_OFF_TUNE, tuneState.offTune + buildup);
}
