export function applyOffTuneBuildup(ctx, action) {
  const { tune } = ctx.states;
  if (
    !action.damage ||
    tune.isMistune ||
    tune.offTuneCooldown
  ) return;

  const offTuneBuildupRate = ctx.hasRule('mornye_offTuneBuildupRate') ? 1.5 : 1;
  const hitCount = action.damage.compressed.hitCount;

  tune.offTune += 10 * offTuneBuildupRate * hitCount;
  if (tune.offTune < 300) return;

  tune.offTune = 300;
  tune.isMistune = true;
}
