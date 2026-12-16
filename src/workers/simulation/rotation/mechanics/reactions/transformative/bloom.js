import { consumeAura } from '../aura';
import { decayBuffUses } from '../../../states';
import { buildSnapshot } from './buildSnapshot';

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
        const snapshot = buildSnapshot(ctx, oldestCore.ownerId, 'bloom', 'dendro');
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

export function advanceBloomTimers(bloomState, step) {
  for (const core of bloomState.cores) {
    core.timeLeft -= step;
  }
}

export function fireBloomCores(ctx) {
  const bloomState = ctx.states.aura.bloom;
  if (!bloomState) return;

  while (bloomState.cores[0]?.timeLeft <= 0) {
    const core = bloomState.cores.shift();

    if (ctx.states.globalCooldowns.bloom?.length !== 2) {
      (ctx.states.globalCooldowns.bloom ??= []).push(500);

      if (ctx.saveSnapshots) {
        ctx.snapshots.push(buildSnapshot(ctx, core.ownerId, 'bloom', 'dendro'));
      }

      decayBuffUses(ctx, bloomAction, [core.ownerId]);

      ctx.runEffects('hit', { action: bloomAction });
    }
  }
}
