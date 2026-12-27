import { runRemoveEffect, runUseEffect, runApplyEffect } from '../states';
import { runRuleCommand } from '../rules';

function runRemoveCommand(ctx, effect, spec) {
  const { memberIds } = ctx.cache;
  const { memberEffects, globalEffects } = ctx.states;

  switch (effect.stores) {
    case undefined:
      runRemoveEffect(memberEffects[effect.ownerId][effect.key], spec);
      break;

    case 'global':
      runRemoveEffect(globalEffects[effect.key], spec);
      break;

    case '$first':
      runRemoveEffect(memberEffects[memberIds[0]][effect.key], spec);
      break;

    case '$applier':
    case '$onField':
    case '$team':
    case '$ally':
      for (const idStr in memberEffects) {
        runRemoveEffect(memberEffects[idStr][effect.key], spec);
      }
      break;

    default:
      runRemoveEffect(memberEffects[effect.stores][effect.key], spec);
      break;
  }
}

function runUseCommand(ctx, effect, spec = {}, applier) {
  const { memberIds } = ctx.cache;
  const { memberEffects, globalEffects } = ctx.states;

  if (!effect.use) return;

  function handleState(state) {
    if (!state) return;
    if (spec.respectCooldown && state.useCooldown) return;

    for (const [index, use] of effect.use.entries()) {
      if (!ctx.runFilter(use.filter, effect.ownerId, {}, applier)) continue;

      const useSpec = {};
      if (effect.snapshotBuffs) {
        useSpec.snapshotBuffs = state.snapshotBuffs[index];
      }

      runUseEffect(ctx, state, use, useSpec);

      if (use.commands) {
        for (let i = 0; i < Math.round(state.stacks); i++) {
          ctx.runCommands(use.commands, effect.ownerId, applier);
        }
      }
      break;
    }
  }

  switch (effect.stores) {
    case undefined:
      handleState(memberEffects[effect.ownerId][effect.key]);
      break;

    case 'global':
      handleState(globalEffects[effect.key]);
      break;

    case '$first':
      handleState(memberEffects[memberIds[0]][effect.key]);
      break;

    case '$applier':
    case '$onField':
    case '$team':
    case '$ally':
      for (const idStr in memberEffects) {
        handleState(memberEffects[idStr][effect.key]);
      }
      break;

    default:
      handleState(memberEffects[effect.stores][effect.key]);
      break;
  }
}

export function runCommands(ctx, commands, sourceId, applier, state) {
  const effectDefs = ctx.cache.member[sourceId].effects;

  for (const { filter, type, key, spec, rule } of commands) {
    if (!ctx.runFilter(filter, sourceId, {}, applier)) continue;

    if (type === 'rule') {
      runRuleCommand(ctx, rule, effectDefs[key], spec, state);
      continue;
    }

    const effect = effectDefs[key];
    if (!effect) throw new Error(`Could not resolve effect: ${key}`);

    switch (type) {
      case 'remove':
        runRemoveCommand(ctx, effect, spec);
        break;

      case 'use':
        runUseCommand(ctx, effect, spec, applier);
        break;

      case 'apply':
        runApplyEffect(ctx, effect, spec, { applier });
        break;
    }
  }
}
