import { CHARACTER, GI } from '@/data';
import { clamp } from '@/utils';

export function tryNightsoulBurst(ctx, action) {
  const { cache, states } = ctx;
  const { globalCooldowns } = states;

  const nightsoulBurstInterval = cache.nightsoulBurst;
  if (!nightsoulBurstInterval) return;
  if (!action.damage?.compressed) return;
  if (globalCooldowns.nightsoulBurst) return;

  globalCooldowns.nightsoulBurst = nightsoulBurstInterval;
  ctx.runEffects('nightsoulBurst');
}

export function updateNightsoulPoints(ctx, action) {
  if (!action.nightsoul) return;

  const { blessing, value, reset } = action.nightsoul;
  const state = ctx.states.nightsoul[action.ownerId];

  if (value != null) {
    const nightsoulLimit = CHARACTER[GI][action.ownerId].nightsoul;
    state.points = clamp(state.points + value, 0, nightsoulLimit);

    if (value < 0 && ctx.hasRule('mavuika_fightingSpirit')) {
      const hasC1 = ctx.hasRule('mavuika_c1');
      const stacks = hasC1 ? -value * 1.25 : -value;
      const fightingSpiritKey = ctx.cache.member[10000106].effectKeys['burst_fightingSpirit'];
      const c1Key = ctx.cache.member[10000106].effectKeys['c1'];
      ctx.runCommands([
        {
          type: 'apply',
          key: fightingSpiritKey,
          spec: { stacks },
        },
        ...(hasC1 ? [{
          type: 'apply',
          key: c1Key,
          spec: { duration: 8000 },
        }] : []),
      ], 10000106, action.ownerId);
    }
  }

  if (blessing != null) {
    state.blessing = blessing;
  }

  if (reset) {
    state.points = 0;
  }

  ctx.runEffects('nightsoulUpdate', { action });
}
