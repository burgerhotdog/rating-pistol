import { buildTransformativeReactionSnapshot } from '../../../snapshot';
import { consumeAura } from '../aura';
import { decayBuffUses } from '../../../states';

const bloomAction = {
  damage: {
    type: 'bloom',
    element: 'dendro',
  },
};

const bloomReaction = {
  reaction: 'bloom',
  elements: ['dendro', 'hydro'],
};

export function reactBloom(ctx, applier, auraElement, gaugeUnits, action) {
  const auraStore = ctx.states.aura;
  const bloomState = auraStore.bloom ??= {
    reaction: 'bloom',
    cores: [],
    seedsOfDeceit: 0,
  };

  if (ctx.hasRule('seedsOfDeceit')) {
    bloomState.seedsOfDeceit++;
  } else {
    const burstDelay = ctx.hasRule('nilouBountifulCores') ? 400 : 6000;
    bloomState.cores.push({ timeLeft: burstDelay, ownerId: applier });
  }


  if (bloomState.cores.length > 5) {
    const oldestCore = bloomState.cores.shift();

    if (ctx.states.globalCooldowns.bloom?.length !== 2) {
      (ctx.states.globalCooldowns.bloom ??= []).push(500);

      if (ctx.saveSnapshots) {
        const snapshot = buildTransformativeReactionSnapshot(ctx, oldestCore.ownerId, 'bloom', 'dendro');
        ctx.snapshots.push(snapshot);
      }

      decayBuffUses(ctx, bloomAction, [oldestCore.ownerId]);
      ctx.runEffects('hit', { action: bloomAction });
    }
  }

  const unitsModifier = auraElement === 'hydro' ? 2 : 0.5;

  const excess = consumeAura(auraStore, auraElement, gaugeUnits * unitsModifier) / unitsModifier;

  ctx.runEffects('reaction', { ownerId: applier, action, reaction: bloomReaction });

  return excess;
}
