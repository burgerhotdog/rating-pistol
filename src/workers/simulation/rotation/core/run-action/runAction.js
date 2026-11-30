import { GI, WW, ZZZ } from '@/data';
import { applyGauge, getVerdantDewMult } from '../../reactions';
import {
  advanceStates,
  decayBuffUses,
  updateBondOfLife,
  tryNightsoulBurst,
  updateNightsoulPoints,
  consumeNegativeStatuses,
  inflictNegativeStatuses,
  replaceNegativeStatuses,
  applyOffTuneBuildup,
  inflictTuneShifting,
  calcStunMult,
  updateUnison,
  updateSourcewaterDroplets,
} from '../../states'
import { canSnapshot, buildSnapshot } from '../../snapshot';
import { getModifiedAction } from './getModifiedAction';
import { handleHealing } from './healing';
import { handleShield } from './shield';
import { handleRestoreEnergy } from './restoreEnergy';
import { handleHealth } from './health';

export function runAction(ctx, action, options = {}) {
  const { noDuration } = options;
  const { gameId } = ctx.cache;
  const modifiedAction = getModifiedAction(ctx, action);
  const runEffectsWhen = (when) => ctx.runEffects(when, { action: modifiedAction });
  const { duration = 0, hitOffsets = [0] } = modifiedAction;
  let actionRuntime = 0;

  function advanceTimeTo(timestamp) {
    if (noDuration) return;

    const elapsed = timestamp - actionRuntime;
    if (elapsed <= 0) return;

    advanceStates(ctx, elapsed);
    actionRuntime += elapsed;
  };

  // Action timeline
  runEffectsWhen('start');
  advanceTimeTo(hitOffsets[0]);

  runEffectsWhen('use');
  if (gameId === WW) {
    updateUnison(ctx, modifiedAction);
  }

  const verdantDewMult = getVerdantDewMult(ctx, modifiedAction);

  let damageSnapshot;
  let healingSnapshot;
  let shieldSnapshot;
  if (canSnapshot(modifiedAction)) {
    if (modifiedAction.damage && ctx.saveSnapshots) {
      damageSnapshot = buildSnapshot(ctx, modifiedAction, 'damage', options);
    }

    // Built even when snapshots aren't saved; the live heal is converted from it below
    if (modifiedAction.healing) {
      healingSnapshot = buildSnapshot(ctx, modifiedAction, 'healing', options);
    }

    if (modifiedAction.shield && ctx.saveSnapshots) {
      shieldSnapshot = buildSnapshot(ctx, modifiedAction, 'shield', options);
    }

    if (gameId === WW && modifiedAction.damage) {
      applyOffTuneBuildup(ctx, modifiedAction);
    }

    decayBuffUses(ctx, modifiedAction);
  }

  handleRestoreEnergy(ctx, modifiedAction);

  if (gameId === GI) {
    updateSourcewaterDroplets(ctx, modifiedAction);
    updateBondOfLife(ctx, modifiedAction);
    updateNightsoulPoints(ctx, modifiedAction);
  }

  if (gameId === WW) {
    consumeNegativeStatuses(ctx, modifiedAction);
    inflictNegativeStatuses(ctx, modifiedAction);
    replaceNegativeStatuses(ctx, modifiedAction);
    inflictTuneShifting(ctx, modifiedAction);
  }

  runEffectsWhen('inflict');

  for (const [hitIndex, offset] of hitOffsets.entries()) {
    advanceTimeTo(offset);

    let rxnScaleMult = 1;
    let rxnScaleFlat = 0;
    if (gameId === GI) {
      const { scaleMult, scaleFlat } = applyGauge(ctx, modifiedAction) ?? {};
      rxnScaleMult = scaleMult;
      rxnScaleFlat = scaleFlat;
    }
    if (gameId === ZZZ) {
      rxnScaleMult = calcStunMult(ctx, modifiedAction);
    }

    if (damageSnapshot && ctx.saveSnapshots) {
      ctx.snapshots.push({
        ...damageSnapshot,
        runtime: damageSnapshot.runtime + actionRuntime - hitOffsets[0],
        unresolved: {
          ...damageSnapshot.unresolved,
          scale: rxnScaleMult,
          scaleFlat: rxnScaleFlat,
          dew: verdantDewMult,
        },
      });
    }

    // Healing/shield are a single occurrence regardless of hit count, so only
    // handle them once, on the first hit, instead of once per hit
    if (hitIndex === 0) {
      handleHealth(ctx, modifiedAction);
      handleHealing(ctx, modifiedAction, healingSnapshot);
      handleShield(ctx, modifiedAction);

      if (ctx.saveSnapshots) {
        if (healingSnapshot) ctx.snapshots.push(healingSnapshot);
        if (shieldSnapshot) ctx.snapshots.push(shieldSnapshot);
      }
    }

    if (gameId === GI) {
      tryNightsoulBurst(ctx, modifiedAction);
    }

    runEffectsWhen('hit');
  }

  advanceTimeTo(duration);
  runEffectsWhen('end');
}
