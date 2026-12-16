import { decayBuffUses } from '../../../states';
import { applyAura, consumeAura, decayElementalAura } from '../aura';
import { applyPyro } from '../applyGauge';
import { buildSnapshot } from './buildSnapshot';

const burningAction = {
  damage: {
    type: 'burning',
    element: 'pyro',
  },
};

const burningReaction = {
  reaction: 'burning',
  elements: ['pyro', 'dendro'],
};

export function reactBurning(ctx, applier, gaugeElement, gaugeUnits, action) {
  ctx.states.aura.burning ??= {
    reaction: 'burning',
    gauge: 2,
    timer: 250,
    ownerId: applier,
  };

  applyAura(ctx, gaugeElement, gaugeUnits);

  ctx.runEffects('reaction', { ownerId: applier, action, reaction: burningReaction });

  return 0;
}

export function refreshBurning(ctx, applier, gaugeElement, gaugeUnits) {
  ctx.states.aura.burning.ownerId = applier;

  if (gaugeElement === 'dendro') {
    ctx.states.aura.dendro.gauge = gaugeUnits;
  } else {
    applyAura(ctx, 'pyro', gaugeUnits);
  }

  return 0;
}

export function fireBurning(ctx) {
  const burningState = ctx.states.aura.burning;

  if (burningState?.timer <= 0) {
    if (ctx.saveSnapshots) {
      ctx.snapshots.push(buildSnapshot(ctx, burningState.ownerId, 'burning', 'pyro'));
    }

    decayBuffUses(ctx, burningAction, [burningState.ownerId])

    burningState.timer = 250;

    if (!ctx.states.globalCooldowns.burning) {
      ctx.states.globalCooldowns.burning = 2000;
      applyPyro(ctx, 1, burningState.ownerId);
    }

    ctx.runEffects('hit', { action: burningAction });
  }
}

function decayDendroAura(auraStore, elapsed) {
  const state = auraStore.dendro;
  const specialDecayRate = Math.max(0.0004, 2 * state.decayRate);

  consumeAura(auraStore, 'dendro', elapsed * specialDecayRate);
  return !auraStore.dendro;
}

export function advanceBurningTimers(ctx, step) {
  const auraStore = ctx.states.aura;
  if (!auraStore.burning) return;

  auraStore.burning.timer -= step;
  decayElementalAura(auraStore, 'pyro', step);
  decayDendroAura(auraStore, step);
}
