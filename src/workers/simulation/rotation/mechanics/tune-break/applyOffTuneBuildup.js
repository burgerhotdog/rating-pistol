function getOffTuneBuildupRate(ctx) {
  let rate = 1;

  if (ctx.hasRule('mornye_offTuneBuildupRate')) {
    rate += 0.5;
  }

  return rate;
}

export function applyOffTuneBuildup(ctx, action) {
  if (!Object.hasOwn(action, 'damage')) return;
  if (!Object.hasOwn(action.damage, 'offTuneBuildup')) return;

  const { tune } = ctx.states;
  if (tune.offTune === 36 || tune.offTuneCooldown) return;

  const buildup = action.damage.offTuneBuildup * getOffTuneBuildupRate(ctx);

  tune.offTune = Math.min(36, tune.offTune + buildup);
}
