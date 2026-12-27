export function inflictTuneShifting(ctx, action) {
  const tuneState = ctx.states.tune;
  const shiftingType = action?.inflict?.shifting;
  if (!shiftingType) return;

  tuneState.shifting = shiftingType;
  tuneState.shiftingTimeLeft = 25000;
}
