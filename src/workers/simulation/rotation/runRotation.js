import { CHARACTER, WW, ZZZ } from '@/data';
import { resolveSnapshot } from './snapshot';
import { runTuneBreak } from './mechanics/tune-break';
import { handleUnisonResponse } from './mechanics/unison';
import { tryOutro } from './mechanics/concerto';
import { initCtx } from './initCtx';

function swapOnFieldId(ctx, memberId) {
  const { cache, states } = ctx;
  const { gameId } = cache;
  const { onFieldId: prevId } = states;
  if (memberId === prevId) return;

  if (prevId) ctx.runEffects('swapOff', { ownerId: prevId });
  states.onFieldId = memberId;
  ctx.runEffects('swapOn', { ownerId: memberId });

  if (gameId === WW) {
    if (prevId) handleUnisonResponse(ctx, prevId, memberId);
  }
}

function runCycle(ctx, order, initMode = false) {
  const { cache } = ctx;
  const { gameId, memberIds } = cache;
  const appearances = Object.fromEntries(memberIds.map((id) => [id, 0]));

  function getRotation(memberId) {
    const { rotation, rotationInit, rotationUnison } = cache.member[memberId];

    if (initMode) {
      return rotationInit ?? [];
    }

    if (gameId !== WW) {
      return rotation;
    }

    if (appearances[memberId] % 2) {
      return rotation;
    } else {
      return rotationUnison ?? rotation;
    }
  }

  for (const memberId of order) {
    swapOnFieldId(ctx, memberId);

    const rotation = getRotation(memberId);

    if (!initMode && gameId === ZZZ && CHARACTER[ZZZ][memberId].type === 'stun') {
      while (!ctx.states.daze.stunned) {
        for (const action of rotation) {
          ctx.runAction(action);
          if (ctx.states.daze.stunned) break;
        }
      }
    } else {
      for (const action of rotation) {
        ctx.runAction(action);

        if (gameId === WW) {
          if (ctx.states.tune.isMistune()) {
            runTuneBreak(ctx);
          }
        }
      }

      if (gameId === WW) {
        if (ctx.logsEnabled && !initMode && ctx.saveSnapshots) {
          const concerto = ctx.states.concerto[memberId];
          const { name } = CHARACTER[WW][memberId];
          console.log(`Concerto: ${name}`, concerto);
        }

        tryOutro(ctx, memberId);
      }
    }

    appearances[memberId]++;
  }
}

export const runRotation = (cache, equipMaps, options = {}) => {
  const { specId, disableUlt = undefined, logsEnabled = false } = options;
  const { memberIds } = cache;

  const ctx = initCtx(cache, equipMaps, specId, disableUlt, logsEnabled);
  ctx.runEffects('enterCombat');

  // Rotation loop
  const memberOrder = cache.rotationOrder ?? memberIds.toReversed();

  runCycle(ctx, memberOrder, true);
  runCycle(ctx, memberOrder);
  ctx.saveSnapshots = true;
  runCycle(ctx, memberOrder);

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
