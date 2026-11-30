function getBaseBuildup(action) {
  switch (action.damage.type) {
    case 'basicAttack': return 5;
    case 'heavyAttack': return 10;
    case 'resonanceSkill': return 30;
    case 'resonanceLiberation': return 90;
    case 'introSkill': return 20;
    default: return 0;
  }
}

function getOffTuneBuildupRate(ctx) {
  let rate = 1;

  if (ctx.hasRule('mornye_offTuneBuildupRate')) {
    rate += 0.5;
  }

  return rate;
}

export function applyOffTuneBuildup(ctx, action) {
  if (!Object.hasOwn(action, 'damage')) return;
  if (action.ownerId !== ctx.states.onFieldId) return;
  if (action.category === 'echoSkill') return;

  const { tune } = ctx.states;
  if (tune.offTune === 300 || tune.offTuneCooldown) return;

  const buildup = getBaseBuildup(action) * getOffTuneBuildupRate(ctx);

  tune.offTune = Math.min(300, tune.offTune + buildup);
}
