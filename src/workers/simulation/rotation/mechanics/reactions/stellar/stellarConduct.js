import { consumeAura } from '../aura';

const stellarConductReaction = {
  reaction: 'stellarConduct',
  elements: ['cryo', 'electro'],
};

export function reactStellarConduct(ctx, ownerId, auraKey, gaugeUnits, action) {
  const auraStore = ctx.states.aura;

  const state = auraStore.stellarConduct ??= {
    reaction: 'stellarConduct',
    multiplier: 1,
    bonus: 0.2,
    hits: 0,
    timer: 4000,
  };

  state.timeLeft = 7000;

  const excess = consumeAura(auraStore, auraKey, gaugeUnits);

  ctx.runEffects('reaction', { ownerId, action, reaction: stellarConductReaction });

  return excess;
}

export function advanceStellarConductTimers(ctx, step) {
  const auraStore = ctx.states.aura;
  const state = auraStore.stellarConduct;
  if (!state) return;

  state.timeLeft -= step;
  state.timer -= step;

  if (state.timeLeft <= 0) {
    delete auraStore.stellarConduct;
    return;
  }

  if (state.timer <= 0) {
    const hits = Math.min(state.hits, 12);
    state.multiplier = hits ? 1.4 + hits * 0.05 : 1;
    state.bonus = hits ? 0.28 + hits * 0.01 : 0.2;

    state.timer = 4000;
    state.hits = 0;
  }
}
