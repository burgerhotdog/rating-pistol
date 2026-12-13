import { decayBuffUses } from '../../../states';
import { consumeAura, decayElementalAura } from '../aura';
import { buildSnapshot } from './buildSnapshot';

const lunarChargedAction = {
  damage: {
    type: 'lunarCharged',
    element: 'electro',
  },
};

const lunarChargedReaction = {
  reaction: 'lunarCharged',
  elements: ['electro', 'hydro'],
};

export function reactLunarCharged(ctx, ownerId, action) {
  ctx.states.aura.lunarCharged ??= { reaction: 'lunarCharged', timer: 0 };

  ctx.runEffects('reaction', { ownerId, action, reaction: lunarChargedReaction });
}

export function advanceLunarChargedTimers(ctx, step) {
  if (ctx.states.aura.lunarCharged) {
    ctx.states.aura.lunarCharged.timer -= step;
  }

  decayElementalAura(ctx.states.aura, 'electro', step);
  decayElementalAura(ctx.states.aura, 'hydro', step);
}

export function fireLunarCharged(ctx) {
  const lunarChargedState = ctx.states.aura.lunarCharged;

  if (lunarChargedState?.timer <= 0) {
    if (ctx.saveSnapshots) {
      ctx.snapshots.push(buildSnapshot(ctx, 'lunarCharged'));
    }

    decayBuffUses(ctx, lunarChargedAction, ctx.cache.memberIds);
    lunarChargedState.timer = 2000;
    consumeAura(ctx.states.aura, 'electro', 0.4);
    consumeAura(ctx.states.aura, 'hydro', 0.4);

    ctx.runEffects('hit', { action: lunarChargedAction });
  }
}
