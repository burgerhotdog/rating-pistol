import { consumeAura } from '../aura';
import { updateShielded } from '../../../states';

export function reactCrystallize(ctx, ownerId, auraElement, gaugeUnits, action) {
  const auraState = ctx.states.aura;
  const units = gaugeUnits / 2;

  let excess = units;

  if (!ctx.states.globalCooldowns.crystallize) {
    ctx.states.globalCooldowns.crystallize = 1000;

    if (auraElement === 'pyro') {
      excess = Math.min(
        consumeAura(auraState, 'burning', units),
        consumeAura(auraState, 'pyro', units),
      );
    } else {
      excess = consumeAura(auraState, auraElement, units);
    }

    ctx.runEffects('reaction', { ownerId, action, reaction: {
      reaction: 'crystallize',
      elements: ['geo', auraElement],
    }});

    updateShielded(ctx, 15000);
  }

  return excess * 2;
}
