import { consumeAura } from '../aura';

const quickenReaction = {
  reaction: 'quicken',
  elements: ['dendro', 'electro'],
};

export function reactQuicken(ctx, ownerId, auraElement, gaugeUnits, action) {
  const store = ctx.states.aura;
  const prevQuickenGauge = store.quicken?.gauge ?? 0;

  const auraGauge = store[auraElement].gauge;
  const quickenGauge = Math.min(auraGauge, gaugeUnits);

  if (quickenGauge > prevQuickenGauge) {
    const quickenDuration = (quickenGauge * 5 + 6) * 1000;
    const decayRate = quickenGauge / quickenDuration;

    store.quicken = {
      reaction: 'quicken',
      gauge: quickenGauge,
      decayRate,
    };
  }

  const excessGaugeUnits = consumeAura(ctx.states.aura, auraElement, gaugeUnits);

  ctx.runEffects('reaction', { ownerId, action, reaction: quickenReaction });

  return excessGaugeUnits;
}

export function advanceQuicken(auraStore, elapsed) {
  const state = auraStore.quicken;

  state.gauge -= elapsed * state.decayRate;

  const isDepleted = state.gauge <= 0;

  if (isDepleted) {
    delete auraStore.quicken;
  }

  return isDepleted;
}
