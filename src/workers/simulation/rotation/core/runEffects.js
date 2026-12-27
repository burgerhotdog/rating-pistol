import { GI } from '@/data';
import { runRemoveEffect, runUseEffect, runApplyEffect } from '../states';

function handleBy(ctx, by, triggerId, defaultId, effectOwnerId) {
  if (!by) return triggerId === defaultId;

  const { memberIds } = ctx.cache;

  switch (by) {
    case '$any':
      return true;
    case '$team':
      return memberIds.includes(triggerId);
    case '$ally':
      return memberIds.includes(triggerId) && triggerId !== effectOwnerId;
    case '$first':
      return triggerId === memberIds[0];
    default:
      return triggerId === by;
  }
}

function selectRemove(ctx, when, state, event, storeOwnerId) {
  const { effect } = state;
  if (!effect.remove) return;

  const ownerField = effect.ownerId === ctx.states.onFieldId ? 'onField' : 'offField';
  const triggerId = event.ownerId ?? event.action?.ownerId ?? storeOwnerId;

  for (const [index, remove] of effect.remove.entries()) {
    if (remove.when !== when) continue;
    if (!handleBy(ctx, remove.by, triggerId, storeOwnerId, effect.ownerId)) continue;
    if (remove.field && remove.field !== ownerField) continue;
    if (!ctx.runFilter(remove.filter, effect.ownerId, event, triggerId)) continue;

    return { state, index };
  }
}

function selectUse(ctx, when, state, event, storeOwnerId) {
  const { effect } = state;
  if (!effect.use) return;

  const ownerField = effect.ownerId === ctx.states.onFieldId ? 'onField' : 'offField';
  const triggerId = event.ownerId ?? event.action?.ownerId ?? storeOwnerId;

  for (const [index, use] of effect.use.entries()) {
    if (use.when !== when) continue;
    if (!handleBy(ctx, use.by, triggerId, storeOwnerId, effect.ownerId)) continue;
    if (state.isRunning || state.useCooldown) continue;
    if (use.field && use.field !== ownerField) continue;
    if (!ctx.runFilter(use.filter, effect.ownerId, event, triggerId)) continue;

    return { state, index };
  }
}

function scanEffects(ctx, when, event, type) {
  const queue = [];

  for (const effectKey in ctx.states.globalEffects) {
    const state = ctx.states.globalEffects[effectKey];

    const result = type === 'remove'
      ? selectRemove(ctx, when, state, event)
      : selectUse(ctx, when, state, event);

    if (result) {
      queue.push({ ...result, fieldId: event.ownerId ?? event.action?.ownerId });
    }
  }

  for (const memberId in ctx.states.memberEffects) {
    const memberStore = ctx.states.memberEffects[memberId];

    for (const effectKey in memberStore) {
      const state = memberStore[effectKey];

      const result = type === 'remove'
        ? selectRemove(ctx, when, state, event, Number(memberId))
        : selectUse(ctx, when, state, event, Number(memberId));

      if (result) {
        queue.push({ ...result, fieldId: event.ownerId ?? event.action?.ownerId ?? Number(memberId) });
      }
    }
  }

  return queue;
}

function executeRemove(ctx, state, index, fieldId) {
  const { effect } = state;

  const remove = effect.remove[index];

  runRemoveEffect(state, remove);

  if (remove.commands) {
    ctx.runCommands(remove.commands, effect.ownerId, fieldId ?? effect.ownerId);
  }
}

function executeUse(ctx, state, index, fieldId) {
  const { effect, stacks } = state;

  const use = effect.use[index];

  const useSpec = {};
  if (effect.snapshotBuffs) {
    useSpec.snapshotBuffs = state.snapshotBuffs[index];
  }

  runUseEffect(ctx, state, use, useSpec);

  if (use.commands) {
    for (let i = 0; i < Math.round(stacks); i++) {
      ctx.runCommands(use.commands, effect.ownerId, fieldId ?? effect.ownerId);
    }
  }
}

function selectApply(ctx, when, effect, event) {
  const { onFieldId, applyCooldowns } = ctx.states;
  if (!effect.apply || applyCooldowns[effect.key]) return;

  const applier = event.ownerId ?? event.action?.ownerId ?? effect.ownerId;
  const ownerField = effect.ownerId === onFieldId ? 'onField' : 'offField';

  for (const apply of effect.apply) {
    if (apply.when !== when) continue;
    if (!handleBy(ctx, apply.by, applier, effect.ownerId, effect.ownerId)) continue;
    if (apply.field && apply.field !== ownerField) continue;
    if (!ctx.runFilter(apply.filter, effect.ownerId, event, applier)) continue;

    return { effect, apply, applier };
  }
}

function scanApply(ctx, when, event) {
  const { cache } = ctx;
  const queue = [];

  for (const id in cache.member) {
    const memberEffects = cache.member[id].effects;

    for (const effectKey in memberEffects) {
      const effect = memberEffects[effectKey];
      const result = selectApply(ctx, when, effect, event);
      if (result) queue.push(result);
    }
  }

  if (cache.gameId === GI) {
    for (const effect of cache.teamResonance.effects) {
      const result = selectApply(ctx, when, effect, event);
      if (result) queue.push(result);
    }
  }

  return queue;
}

export function runEffects(ctx, when, event = {}) {
  const removeQueue = scanEffects(ctx, when, event, 'remove');
  const useQueue = scanEffects(ctx, when, event, 'use');
  const applyQueue = scanApply(ctx, when, event);

  // Execute
  for (const { state, index, fieldId } of removeQueue) {
    const { store, effect } = state;
    if (store[effect.key] !== state) continue;
    executeRemove(ctx, state, index, fieldId);
  }

  for (const { state, index, fieldId } of useQueue) {
    const { store, effect } = state;
    if (store[effect.key] !== state) continue;
    if (state.useCooldown) continue;
    executeUse(ctx, state, index, fieldId);
  }

  for (const { effect, apply, applier } of applyQueue) {
    if (ctx.states.applyCooldowns[effect.key]) continue;
    runApplyEffect(ctx, effect, apply, { applier });

    const commands = apply.commands;
    if (commands) {
      ctx.runCommands(commands, effect.ownerId, applier);
    }
  }
}
