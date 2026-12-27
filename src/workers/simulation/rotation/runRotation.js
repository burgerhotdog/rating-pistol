import { CHARACTER, WW } from '@/data';
import { resolveSnapshot } from './snapshot';
import { runTuneBreak } from './mechanics/tune-break';
import { handleUnisonResponse } from './mechanics/unison';
import { tryOutro } from './mechanics/concerto';
import { initCtx } from './initCtx';

function updateOnFieldId(ctx, prev, next) {
  if (prev) {
    ctx.runEffects('swapOff', { ownerId: prev });
  }

  ctx.states.onFieldId = next;

  if (next) {
    ctx.runEffects('swapOn', { ownerId: next });
  }

  if (ctx.cache.gameId === WW && prev && next) {
    handleUnisonResponse(ctx, prev, next);
  }
}

function runCycle(ctx, order, appearances, init = false) {
  const { gameId } = ctx.cache;

  function getRotation(memberId) {
    const mCache = ctx.cache.member[memberId];

    if (init) {
      if (mCache.rotationInit) {
        return mCache.rotationInit;
      } else {
        return [];
      }
    }

    if (appearances[memberId] % 2) {
      return mCache.rotation;
    } else {
      return mCache.rotationAlt ?? mCache.rotation;
    }
  }

  for (const memberId of order) {
    if (memberId !== ctx.states.onFieldId) {
      updateOnFieldId(ctx, ctx.states.onFieldId, memberId);
    }

    for (const action of getRotation(memberId)) {
      ctx.runAction(action);

      if (
        gameId === WW &&
        action.type !== 'outroSkill' &&
        ctx.states.tune.offTune === 36
      ) {
        runTuneBreak(ctx);
      }
    }

    if (gameId === WW) {
      if (ctx.logsEnabled && !init &&ctx.saveSnapshots) {
        const concerto = ctx.states.concerto[memberId];
        const { name } = CHARACTER[WW][memberId];
        console.log(`Concerto: ${name}`, concerto);
      }

      tryOutro(ctx, memberId);
    }

    appearances[memberId]++;
  }
}

export const runRotation = (cache, equipMaps, specId, disableUlt = undefined, logsEnabled = false) => {
  const { memberIds } = cache;

  const ctx = initCtx(cache, equipMaps, specId, disableUlt, logsEnabled);

  // Rotation loop
  const memberOrder = cache.rotationOrder ?? memberIds.toReversed();
  const appearances = Object.fromEntries(memberIds.map((id) => [id, 0]));
  ctx.runEffects('enterCombat');
  runCycle(ctx, memberOrder, appearances, true);
  runCycle(ctx, memberOrder, appearances);
  ctx.saveSnapshots = true;
  runCycle(ctx, memberOrder, appearances);

  const durationSeconds = ctx.states.runtime / 1000;
  if (durationSeconds <= 0) throw new Error('Rotation cannot advance simulation time');

  // Resolve snapshots
  for (const snapshot of ctx.snapshots) {
    resolveSnapshot(ctx, snapshot);
  }

  if (!specId) {
    return {
      snapshots: ctx.snapshots.map(({ unresolved: _, ...snapshot }) => snapshot),
      energyRecord: ctx.energyRecord,
      durationSeconds,
    };
  }

  return {
    snapshots: (buildMap) => ctx.snapshots.map((snapshot) => {
      const resolved = { ...snapshot };

      if (typeof snapshot.damage === 'function') {
        resolved.damage = snapshot.damage(buildMap);
      }

      if (typeof snapshot.healing === 'function') {
        resolved.healing = snapshot.healing(buildMap);
      }

      if (typeof snapshot.shield === 'function') {
        resolved.shield = snapshot.shield(buildMap);
      }

      return resolved;
    }),
    energyRecord: ctx.energyRecord,
    durationSeconds,
  };
};
