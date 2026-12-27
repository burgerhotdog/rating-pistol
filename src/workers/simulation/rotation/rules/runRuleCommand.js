import { CHARACTER, GI } from '@/data';
import { toMergedObj, getAttr } from '@/utils';
import { buildSnapshot } from '../mechanics/reactions/transformative/buildSnapshot';
import { decayBuffUses, runApplyEffect, runUseEffect, updateHealth } from '../states';
import { updateBondOfLife } from '../mechanics/bond-of-life';
import { countGeoConstructs } from '../mechanics/geo-constructs';
import { applyUnisonBoon } from '../mechanics/unison';
import { inflictStatus } from '../mechanics/negative-status';

const ruleHandlers = {
  venti_restoreEnergy(ctx, _, __, state) {
    if (!state.absorbElement) return;
    const { memberIds } = ctx.cache;

    const targets = memberIds.filter((memberId) => {
      const { element } = CHARACTER[GI][memberId];
      return element === state.absorbElement;
    });

    ctx.runAction({
      restoreEnergy: {
        targets,
        flat: 15
      },
    });
  },

  zhongli_steleResonance(ctx, effect, _, state) {
    const geoConstructs = countGeoConstructs(ctx);
    const resonanceState = ctx.states.memberEffects[10000030][effect.key];
    const snapshotBuffs = state.snapshotBuffs[0];
    for (let i = 0; i < geoConstructs - 1; i++) {
      runUseEffect(ctx, resonanceState, effect.use[0], { snapshotBuffs });
    }
  },

  raiden_restoreEnergy(ctx) {
    const { buffMap } = ctx.getBuffMap({ memberId: 10000052, resolveNow: true });
    const statMap = toMergedObj(ctx.buildMaps[10000052], buffMap);

    const erPctAbove100 = (getAttr('energyRecharge%', statMap) - 1) * 100;
    const restorationRatio = erPctAbove100 * 0.006;

    const baseAction = ctx.cache.member[10000052].actions['elementalBurst.11'];

    const modifiedAction = {
      ...baseAction,
      restoreEnergy: {
        ...baseAction.restoreEnergy,
        flat: baseAction.restoreEnergy.flat * restorationRatio,
      },
    };

    ctx.runAction(modifiedAction);
  },

  kaveh_fireCores(ctx) {
    const { aura, globalCooldowns } = ctx.states;
    const cores = aura.bloom?.cores;

    const bloomAction = { damage: { type: 'bloom', element: 'dendro' } };

    while (cores?.length > 0) {
      const core = cores.shift();

      if (globalCooldowns.bloom?.length !== 2) {
        (globalCooldowns.bloom ??= []).push(500);

        if (ctx.saveSnapshots) {
          ctx.snapshots.push(buildSnapshot(ctx, core.ownerId, 'bloom', 'dendro'));
        }
        decayBuffUses(ctx, bloomAction, [core.ownerId]);

        ctx.runEffects('hit', { action: bloomAction });
      }
    }
  },

  arlecchino_balemoon(ctx) {
    const { buffMap } = ctx.getBuffMap({ memberId: 10000096, resolveNow: true });
    const statMap = toMergedObj(ctx.buildMaps[10000096], buffMap);

    const bolRatio = ctx.states.bondOfLife[10000096];
    const hpValue = getAttr('hp', statMap);
    const atkValue = getAttr('atk', statMap);

    const healValue = bolRatio * hpValue * 1.5 + atkValue * 1.5;
    const healRatio = healValue / hpValue;

    const overflow = updateBondOfLife(ctx, { ownerId: 10000096, bondOfLife: -healRatio });

    if (overflow) {
      updateHealth(ctx, 10000096, { value: overflow }, { ownerId: 10000096 });
    }

    ctx.runEffects('healed', { ownerId: 10000096 });
  },

  clorindeHealBol104(ctx) {
    const { buffMap } = ctx.getBuffMap({ memberId: 10000098, resolveNow: true });
    const statMap = toMergedObj(ctx.buildMaps[10000098], buffMap);

    const healRatio = 1.04 * (1 + getAttr('healingBonus%', statMap) + getAttr('healingReceived%', statMap));

    const overflow = updateBondOfLife(ctx, { ownerId: 10000098, bondOfLife: -healRatio });
    if (overflow) {
      updateHealth(ctx, 10000098, { value: overflow }, { ownerId: 10000098 });
    }

    ctx.runEffects('healed', { ownerId: 10000098 });
  },

  clorindeHealBol110(ctx) {
    const { buffMap } = ctx.getBuffMap({ memberId: 10000098, resolveNow: true });
    const statMap = toMergedObj(ctx.buildMaps[10000098], buffMap);

    const healRatio = 1.1 * (1 + getAttr('healingBonus%', statMap) + getAttr('healingReceived%', statMap));

    const overflow = updateBondOfLife(ctx, { ownerId: 10000098, bondOfLife: -healRatio });
    if (overflow) {
      updateHealth(ctx, 10000098, { value: overflow }, { ownerId: 10000098 });
    }

    ctx.runEffects('healed', { ownerId: 10000098 });
  },

  xilonen_nightsoulBurst(ctx) {
    ctx.runEffects('nightsoulBurst');
  },

  nefer_seedsOfDeceit1(ctx) {
    const bloomState = ctx.states.aura.bloom;
    if (!bloomState) return;

    const numCores = bloomState.cores.length;

    bloomState.cores = [];
    bloomState.seedsOfDeceit += numCores;
  },

  nefer_seedsOfDeceit2(ctx, effect, spec) {
    const bloomState = ctx.states.aura.bloom;
    if (!bloomState) return;

    const consumed = Math.min(bloomState.seedsOfDeceit, 3);
    if (consumed <= 0) return;

    bloomState.seedsOfDeceit -= consumed;

    for (let i = 0; i < consumed; i++) {
      runApplyEffect(ctx, effect, spec);
    }
  },

  nicole_arcaneProjection(ctx) {
    const { onFieldId } = ctx.states;
    const { element } = CHARACTER[GI][onFieldId];

    const projectionAction = ctx.cache.member[10000131].actions['elementalBurst.1'];

    ctx.runAction({
      ...projectionAction,
      ownerId: onFieldId,
      damage: {
        ...projectionAction.damage,
        element,
      },
    });
  },

  oceanHuedClam(ctx, effect) {
    ctx.states.rules['oceanHuedClam'] = {
      ownerId: effect.ownerId,
      value: 0,
    };
  },

  seaDyedFoam(ctx, effect) {
    const clamAction = { damage: { element: 'physical' } };

    if (ctx.saveSnapshots) {
      ctx.snapshots.push(buildSnapshot(ctx, effect.ownerId, 'oceanHuedClam', 'physical'));
    }
    decayBuffUses(ctx, clamAction, [effect.ownerId]);

    delete ctx.states.rules.oceanHuedClam;
  },

  roverAero_skill(ctx) {
    const negativeStatusStore = ctx.states.negativeStatuses;
  
    for (const statusKey in negativeStatusStore) {
      if (statusKey === 'aeroErosion') continue;
      const { stacks } = negativeStatusStore[statusKey];
      delete negativeStatusStore[statusKey];
  
      inflictStatus(ctx, 'aeroErosion', stacks);
    }
  },

  luuk_tuneStrainStacks(ctx) {
    ctx.states.tune.ruleStacks += 2;
  },

  denia_resetStrainTimeLeft(ctx) {
    const tuneState = ctx.states.tune;
    if (tuneState.interfered === 'tuneStrain') {
      tuneState.interferedTimeLeft = 30000;
    }
  },

  qingxiao_tuneStrainStack(ctx) {
    ctx.states.tune.ruleStacks++;
  },

  hsin_extraBoon(ctx) {
    applyUnisonBoon(ctx, 'hsin_extraBoon');
  },

  hsin_extraBoonS6(ctx) {
    applyUnisonBoon(ctx, 'hsin_extraBoonS6');
  },
};

export function runRuleCommand(ctx, rule, effect, spec, state) {
  const handler = ruleHandlers[rule];

  if (handler) {
    handler(ctx, effect, spec, state);
  }
}
