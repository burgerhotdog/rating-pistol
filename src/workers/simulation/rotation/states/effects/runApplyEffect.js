import { getBuffMap } from '../../getStatMap';
import { auraCheck } from '../aura';
import { applyCooldown } from '../cooldowns';
import { runRemoveEffect } from './runRemoveEffect';

export function runApplyEffect(ctx, effect, apply = {}, spec = {}) {
  const { memberEffects, globalEffects } = ctx.states;
  const { maxStacks = 1 } = effect;

  function updateState(store, storeOwnerId) {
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
      ...(effect.rampingInterval && {
        rampingTimer: effect.rampingOffset ?? 0,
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

    if (effect.rampingInterval && !apply.extend) {
      state.rampingTimer = effect.rampingOffset ?? 0;
    }

    if (effect.snapshotBuffs) {
      state.snapshotBuffs = effect.use.map((use) =>
        use.action.map((action) =>
          getBuffMap(ctx, { memberId: effect.ownerId, action, snapshot: 'frozen' })
        )
      );
    }

    if (effect.absorbElement) {
      const auraElement = auraCheck(ctx, effect.ownerId);

      if (auraElement) {
        state.absorbElement = auraElement;
        state.absorbCooldown = null;

        if (
          effect.ownerId === 10000043 &&
          effect.ref === 'burst_dotAbsorption' &&
          ctx.hasRule('sucrose_c6')
        ) {
          let key;
          switch (auraElement) {
            case 'pyro':
              key = '10000043.10000043:effect12';
              break;
            case 'hydro':
              key = '10000043.10000043:effect13';
              break;
            case 'electro':
              key = '10000043.10000043:effect14';
              break;
            case 'cryo':
              key = '10000043.10000043:effect15';
              break;
          }

          ctx.runCommands([{ type: 'apply', key }], 10000043, 10000043);
        }
      } else {
        state.absorbElement = null;
        state.absorbCooldown = 300;
      }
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

    // return state.stacks === maxStacks;

    // If effect should be removed when reaching max stacks
    if (state.stacks === maxStacks) {
      if (effect.remove) {
        for (const remove of effect.remove) {
          if (remove.when !== 'maxStacks') continue;

          const wasRemoved = runRemoveEffect(state, remove);

          if (remove.commands) {
            ctx.runCommands(remove.commands, effect.ownerId);
          }

          if (wasRemoved) {
            break;
          }
        }
      }
    }
  }

  for (const target of effect.stores) {
    if (target === 'global') {
      updateState(globalEffects);
    } else if (target === '$applier') {
      updateState(memberEffects[spec.applier], spec.applier);
    } else if (target === '$onField') {
      const { onFieldId } = ctx.states;
      updateState(memberEffects[onFieldId], onFieldId);
    } else if (target in memberEffects) {
      updateState(memberEffects[target], target);
    }
  }

  if (apply.cooldown) {
    applyCooldown(ctx, effect.key, apply.cooldown);
  }
}
