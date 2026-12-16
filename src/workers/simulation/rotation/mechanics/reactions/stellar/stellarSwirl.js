import { decayBuffUses } from '../../../states';
import { applyCryo } from '../applyGauge';
import { consumeAura } from '../aura';
import { buildSnapshot } from './buildSnapshot';

const stellarSwirlReaction = {
  reaction: 'stellarSwirl',
  elements: ['cryo', 'anemo'],
};

const stellarSwirlCryoAction = {
  damage: {
    type: 'stellarSwirl',
    element: 'cryo',
  },
};

const stellarSwirlAnemoAction = {
  damage: {
    type: 'stellarSwirl',
    element: 'anemo',
  },
};

export function reactStellarSwirl(ctx, ownerId, auraKey, gaugeUnits, action) {
  const auraStore = ctx.states.aura;
  const hasWV = ctx.hasRule('wanderingVortex');
  const hasAnaRule = ctx.hasRule('anastasya_a4');

  const state = auraStore.stellarSwirl ??= {
    reaction: 'stellarSwirl',
    timeLeft: hasWV ? 12000 : 8000,
    vortexTimer: Infinity,
    vortexHits: hasAnaRule ? 2 : 0,
    ownerId: null,
    wanderingVortex: 0,
  };

  if (ctx.saveSnapshots) {
    ctx.snapshots.push(buildSnapshot(ctx, 0.75, 'anemo'));
  }
  decayBuffUses(ctx, stellarSwirlAnemoAction, ctx.cache.memberIds);

  const units = gaugeUnits / 2;
  const excess = consumeAura(auraStore, auraKey, units);

  state.timeLeft = hasWV ? 12000 : 8000;
  if (state.vortexTimer === Infinity) {
    state.vortexTimer = 3000;
    if (hasWV) {
      state.wanderingVortex = 6000;
    }
    state.ownerId = ownerId;
  } else {
    state.vortexHits++;
  }

  let detonated;
  const vortexOwner = state.ownerId;

  if (state.vortexHits >= 5) {
    detonated = true;

    if (ctx.saveSnapshots) {
      ctx.snapshots.push(buildSnapshot(ctx, 3, 'cryo'));
    }

    decayBuffUses(ctx, stellarSwirlCryoAction, ctx.cache.memberIds);

    state.vortexTimer = Infinity;
    state.vortexHits = 0;
    state.ownerId = null;
    if (hasWV) {
      state.wanderingVortex = 6000;
    }
  }

  ctx.runEffects('reaction', { ownerId, action, reaction: stellarSwirlReaction });
  ctx.runEffects('hit', { action: stellarSwirlAnemoAction });

  if (detonated) {
    applyCryo(ctx, 1, vortexOwner, stellarSwirlCryoAction);
    ctx.runEffects('hit', { action: stellarSwirlCryoAction });
  }

  return excess * 2;
}

export function advanceStellarSwirlTimers(ctx, step) {
  const auraStore = ctx.states.aura;
  const state = auraStore.stellarSwirl;
  if (!state) return;

  state.timeLeft -= step;
  state.vortexTimer -= step;
  state.wanderingVortex = Math.max(state.wanderingVortex - step, 0);

  if (state.timeLeft <= 0) {
    delete auraStore.stellarSwirl;
  }
}

function tickStellarSwirl(ctx, state) {
  if (ctx.saveSnapshots) {
    const rxnMultiplier = state.vortexHits >= 2 ? 3 : 2;
    ctx.snapshots.push(buildSnapshot(ctx, rxnMultiplier, 'cryo'));
  }

  decayBuffUses(ctx, stellarSwirlCryoAction, ctx.cache.memberIds);

  const vortexOwner = state.ownerId;

  state.vortexTimer = Infinity;
  state.vortexHits = 0;
  state.ownerId = null;
  if (ctx.hasRule('wanderingVortex')) {
    state.wanderingVortex = 6000;
  }

  applyCryo(ctx, 1, vortexOwner);
  ctx.runEffects('hit', { action: stellarSwirlCryoAction });
}

export function fireStellarSwirl(ctx) {
  const state = ctx.states.aura.stellarSwirl;

  if (state?.vortexTimer <= 0) {
    tickStellarSwirl(ctx, state);
  }
}
