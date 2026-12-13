import { decayBuffUses } from '../../../states';
import { consumeAura, decayElementalAura } from '../aura';
import { buildSnapshot } from './buildSnapshot';

const electroChargedAction = {
  damage: {
    type: 'electroCharged',
    element: 'electro',
  },
};

const electroChargedReaction = {
  reaction: 'electroCharged',
  elements: ['electro', 'hydro'],
};

export function reactElectroCharged(ctx, ownerId, action) {
  const state = ctx.states.aura.electroCharged ??= { reaction: 'electroCharged', timer: 0 };
  state.ownerId = ownerId;

  ctx.runEffects('reaction', { ownerId, action, reaction: electroChargedReaction });
}

export function advanceElectroChargedTimers(ctx, step) {
  if (ctx.states.aura.electroCharged) {
    ctx.states.aura.electroCharged.timer -= step;
  }

  decayElementalAura(ctx.states.aura, 'electro', step);
  decayElementalAura(ctx.states.aura, 'hydro', step);
}

export function fireElectroCharged(ctx) {
  const electroChargedState = ctx.states.aura.electroCharged;

  if (electroChargedState?.timer <= 0) {
    let wasHit;

    if (!ctx.states.globalCooldowns.electroCharged) {
      ctx.states.globalCooldowns.electroCharged = 500;
      wasHit = true;

      if (ctx.saveSnapshots) {
        ctx.snapshots.push(buildSnapshot(ctx, electroChargedState.ownerId, 'electroCharged', 'electro'));
      }

      decayBuffUses(ctx, electroChargedAction, [electroChargedState.ownerId]);
    }

    electroChargedState.timer = 1000;

    if (wasHit) {
      consumeAura(ctx.states.aura, 'electro', 0.4);
      consumeAura(ctx.states.aura, 'hydro', 0.4);
    }
  }
}
