function getOffTuneBuildupRate(ctx) {
  let rate = 1;

  if (ctx.hasRule('mornye_offTuneBuildupRate')) {
    rate += 0.5;
  }

  return rate;
}

export function applyOffTuneBuildup(ctx, action) {
  if (!Object.hasOwn(action, 'damage')) return;

  const { tune } = ctx.states;
  if (tune.isMistune || tune.offTuneCooldown) return;

  const { hitCount } = action.damage.compressed;
  const buildupPerHit = 10 * getOffTuneBuildupRate(ctx);

  tune.offTune = Math.min(300, tune.offTune + hitCount * buildupPerHit);
  if (tune.offTune === 300) {
    tune.isMistune = true;
  }
}
