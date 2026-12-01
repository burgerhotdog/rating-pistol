import { GI } from '@/data';
import { updateBondOfLife } from '../../mechanics/bond-of-life';
import {
  updateHealth,
  getTargetId,
  convertHealingToValue,
} from '../../states'

export function handleHealing(ctx, action, healingSnapshot) {
  if (!Object.hasOwn(action, 'healing')) return;

  const foamState = ctx.states.rules.oceanHuedClam;
  const isFoamOwner = foamState?.ownerId === action.ownerId;

  for (const target of action.healing.targets) {
    const targetId = getTargetId(ctx, target);

    const { healing, value } = convertHealingToValue(ctx, healingSnapshot, targetId);

    if (isFoamOwner && healing > 0) {
      foamState.value = Math.min(foamState.value + healing, 30000);
    }

    if (ctx.cache.gameId === GI) {
      if (targetId === 10000096) continue;

      if (targetId === 10000098 && ctx.hasRule('clorindeNightVigil')) {
        updateBondOfLife(ctx, { ownerId: targetId, bondOfLife: value * 0.8 });
        continue;
      }

      const overflow = updateBondOfLife(ctx, { ownerId: targetId, bondOfLife: -value });
      if (overflow) {
        updateHealth(ctx, targetId, { value: overflow }, action);
      }
    } else {
      updateHealth(ctx, targetId, { value }, action);
    }

    ctx.runEffects('healed', { ownerId: targetId, action });
  }
}