import { CHARACTER, GI, WW, ZZZ } from '@/data';
import { advanceStates, decayBuffUses } from '../../states';
import { generateParticles } from '../../mechanics/particles';
import { applyGauge, getVerdantDewMult } from '../../mechanics/reactions';
import { updateSourcewaterDroplets } from '../../mechanics/sourcewater-droplets';
import { updateBondOfLife } from '../../mechanics/bond-of-life';
import { tryNightsoulBurst, updateNightsoulPoints } from '../../mechanics/nightsoul';
import { handleConcerto } from '../../mechanics/concerto';
import {
  consumeNegativeStatuses,
  inflictNegativeStatuses,
} from '../../mechanics/negative-status';
import { applyOffTuneBuildup } from '../../mechanics/tune-break';
import { updateUnison } from '../../mechanics/unison';
import { inflictDaze, calcStunMult } from '../../mechanics/daze';
import { applyAnomaly, fireAnomaly } from '../../mechanics/anomaly';
import { canSnapshot, buildSnapshot } from '../../snapshot';
import { getModifiedAction } from './modifyAction';
import { handleHealing } from './healing';
import { handleShield } from './shield';
import { handleRestoreEnergy } from './restoreEnergy';
import { handleHealth } from './health';
import { failsNeedsState } from './needsState';

export function runAction(ctx, rawAction, options = {}) {
  const { noDuration } = options;
  const { gameId } = ctx.cache;
  const action = getModifiedAction(ctx, rawAction);
  const runEffectsWhen = (when) => ctx.runEffects(when, { action });
  const { duration = 0, hitOffsets = [0] } = action;
  let actionRuntime = 0;

  function advanceTimeTo(timestamp) {
    if (noDuration) return;

    const elapsed = timestamp - actionRuntime;
    if (elapsed <= 0) return;

    advanceStates(ctx, elapsed);
    actionRuntime += elapsed;
  };

  if (Object.hasOwn(action, 'energyCost')) {
    if (ctx.disableUlt === action.ownerId) {
      advanceTimeTo(duration);
      return;
    }

    const { energy: energyStore } = ctx.states;

    const currentEnergy = energyStore[action.ownerId];
    energyStore[action.ownerId] = Math.max(0, currentEnergy - action.energyCost);

    if (ctx.saveSnapshots) {
      ctx.energyRecord[action.ownerId].push({
        runtime: ctx.states.runtime,
        type: 'cost',
        value: action.energyCost,
      });
    }

    if (ctx.hasRule('raiden_resolve')) {
      if (
        action.ownerId !== 10000052 &&
        action.category === 'elementalBurst'
      ) {
        const resolveRatio = ctx.cache.member[10000052].actions['elementalBurst.10'].buff.value;
        const c1Ratio = !ctx.hasRule('raiden_c1')
          ? 1
          : CHARACTER[GI][action.ownerId].element === 'electro'
            ? 1.8
            : 1.2;

        const stacks = action.energyCost * resolveRatio * c1Ratio;

        const resolveKey = ctx.cache.member[10000052].effectKeys['burst_resolve'];

        ctx.runCommands([{
          type: 'apply',
          key: resolveKey,
          spec: { uses: 1, stacks },
        }], 10000052, action.ownerId);
      }
    }
  }

  if (failsNeedsState(ctx, action)) {
    advanceTimeTo(duration);
    return;
  }

  // Action timeline
  runEffectsWhen('start');
  advanceTimeTo(hitOffsets[0]);

  runEffectsWhen('use');
  if (gameId === WW) {
    updateUnison(ctx, action);
  }

  const verdantDewMult = getVerdantDewMult(ctx, action);

  let damageSnapshot;
  let healingSnapshot;
  let shieldSnapshot;
  if (canSnapshot(action)) {
    if (action.damage && (
      ctx.saveSnapshots || (ctx.buildMaps[10000129] && action.damage.compressed)
    )) {
      damageSnapshot = buildSnapshot(ctx, action, 'damage', options);
    }

    // Built even when snapshots aren't saved; the live heal is converted from it below
    if (action.healing) {
      healingSnapshot = buildSnapshot(ctx, action, 'healing', options);
    }

    if (action.shield && ctx.saveSnapshots) {
      shieldSnapshot = buildSnapshot(ctx, action, 'shield', options);
    }

    if (gameId === WW && action.damage) {
      applyOffTuneBuildup(ctx, action);
    }

    decayBuffUses(ctx, action);
  }

  handleRestoreEnergy(ctx, action);

  if (gameId === GI) {
    generateParticles(ctx, action);
    updateSourcewaterDroplets(ctx, action);
    updateBondOfLife(ctx, action);
    updateNightsoulPoints(ctx, action);
  }

  if (gameId === WW) {
    handleConcerto(ctx, action);
    consumeNegativeStatuses(ctx, action);
    inflictNegativeStatuses(ctx, action);

    if (action.inflict?.shifting) {
      ctx.states.tune.inflictShifting(action.inflict.shifting);
    }
  }

  runEffectsWhen('inflict');

  for (const [hitIndex, offset] of hitOffsets.entries()) {
    advanceTimeTo(offset);

    let rxnScaleMult = 1;
    let rxnScaleFlat = 0;
    if (gameId === GI) {
      const { scaleMult, scaleFlat } = applyGauge(ctx, action) ?? {};
      rxnScaleMult = scaleMult;
      rxnScaleFlat = scaleFlat;
    }
    if (gameId === ZZZ) {
      applyAnomaly(ctx, action);
      rxnScaleMult = calcStunMult(ctx, action);
    }

    let hitDamageSnapshot;
    if (damageSnapshot) {
      hitDamageSnapshot = {
        ...damageSnapshot,
        runtime: damageSnapshot.runtime + actionRuntime - hitOffsets[0],
        unresolved: {
          ...damageSnapshot.unresolved,
          scale: rxnScaleMult,
          scaleFlat: rxnScaleFlat,
          dew: verdantDewMult,
        },
      };
      if (ctx.saveSnapshots) ctx.snapshots.push(hitDamageSnapshot);
    }

    // Healing/shield are a single occurrence regardless of hit count, so only
    // handle them once, on the first hit, instead of once per hit
    if (hitIndex === 0) {
      handleHealth(ctx, action);
      handleHealing(ctx, action, healingSnapshot);
      handleShield(ctx, action);

      if (healingSnapshot && ctx.saveSnapshots) ctx.snapshots.push(healingSnapshot);
      if (shieldSnapshot) ctx.snapshots.push(shieldSnapshot);
    }

    if (gameId === GI) {
      tryNightsoulBurst(ctx, action);
    }

    if (gameId === ZZZ) {
      inflictDaze(ctx, action, hitIndex);
    }

    ctx.runEffects('hit', { action, damageSnapshot: hitDamageSnapshot });

    if (gameId === ZZZ) {
      fireAnomaly(ctx, action);
    }
  }

  advanceTimeTo(duration);
  runEffectsWhen('end');
}
