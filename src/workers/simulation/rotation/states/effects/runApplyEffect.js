import { applyCooldown } from '../cooldowns';
import { absorbElement } from '../../mechanics/reactions';

export function runApplyEffect(ctx, effect, apply = {}, spec = {}) {
  const { memberIds } = ctx.cache;
  const { memberEffects, globalEffects } = ctx.states;
  const { maxStacks = 1 } = effect;

  function updateState(store, storeOwnerId) {
    if (!store) return;

    const prev = store[effect.key];
    if (prev && effect.maxExtensions && !prev.extensionsLeft && apply.extend) {
      return;
    }

    const state = store[effect.key] ??= {
      ownerId: storeOwnerId,
      store,
      effect,
      stacks: 0,
      ...(apply.offset && {
        useCooldown: apply.offset,
      }),
      ...(effect.maxExtensions && {
        extensionsLeft: effect.maxExtensions,
      }),
      ...(effect.independentStacks && {
        independentStacks: [],
      }),
    };

    const stacksToApply = apply.stacks ?? 1;
    state.stacks = Math.min(state.stacks + stacksToApply, maxStacks);

    if (apply.duration) {
      if (effect.independentStacks) {
        for (let i = 0; i < stacksToApply; i++) {
          state.independentStacks.push(apply.duration);
        }
        const excess = state.independentStacks.length - maxStacks;
        if (excess > 0) {
          state.independentStacks.splice(0, excess);
        }
      } else {
        state.timeLeft ??= 0;

        if (apply.extend) {
          state.timeLeft += apply.duration;
        } else {
          state.timeLeft = Math.max(apply.duration, state.timeLeft);
        }
      }
    }

    if (apply.uses) {
      state.usesLeft ??= 0;

      if (apply.extend) {
        state.usesLeft += apply.uses;
      } else {
        state.usesLeft = Math.max(apply.uses, state.usesLeft);
      }
    }

    if (effect.maxExtensions) {
      if (apply.extend) {
        state.extensionsLeft--;
      } else {
        state.extensionsLeft = effect.maxExtensions;
      }
    }

    if (apply.offset && !apply.extend) {
      state.useCooldown ??= apply.offset;
    }

    if (Object.hasOwn(effect, 'snapshotBuffs')) {
      state.snapshotBuffs = effect.use.map((use) =>
        use.action.map((action) =>
          ctx.getBuffMap({ memberId: effect.ownerId, action, snapshot: 'frozen' })
        )
      );
    }

    if (Object.hasOwn(effect, 'absorbElement')) {
      absorbElement(ctx, state);
    }

    // If same effect was already applied by another member
    if (!effect.stackable) {
      for (const id in ctx.cache.member) {
        const member = ctx.cache.member[id];
        if (member.id === effect.ownerId) continue;

        const otherEffectId = `${member.id}.${effect.category}`;
        if (otherEffectId in store) {
          delete store[otherEffectId];
        }
      }
    }

    // If state represents a geo construct
    if (effect.geoConstruct) {
      ctx.runEffects('createGeoConstruct', { ownerId: effect.ownerId });
    }
  }

  switch (effect.stores) {
    case undefined:
      updateState(memberEffects[effect.ownerId], effect.ownerId);
      break;

    case 'global':
      updateState(globalEffects)
      break;

    case '$first':
      updateState(memberEffects[memberIds[0]], memberIds[0]);
      break;

    case '$applier':
      updateState(memberEffects[spec.applier], spec.applier);
      break;

    case '$onField':
      updateState(memberEffects[ctx.states.onFieldId], ctx.states.onFieldId);
      break;

    case '$team':
      for (const memberId of ctx.cache.memberIds) {
        updateState(memberEffects[memberId], memberId);
      }
      break;

    case '$ally':
      for (const memberId of ctx.cache.memberIds) {
        if (memberId === effect.ownerId) continue;
        updateState(memberEffects[memberId], memberId);
      }
      break;

    default:
      updateState(memberEffects[effect.stores], effect.stores);
      break;
  }

  if (apply.cooldown) {
    applyCooldown(ctx, effect.key, apply.cooldown);
  }
}
