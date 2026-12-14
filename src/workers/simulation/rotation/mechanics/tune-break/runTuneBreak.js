import { toMergedObj } from '@/utils';
import { runApplyEffect } from '../../states/effects';
import { runTuneFormula } from '../../formula/tuneFormula';

const tuneBreakAction = {
  id: 'system:tuneBreak',
  ownerId: 'system',
  name: 'Tune Break',
  type: 'tuneBreak',
  damageType: 'tuneBreak',
  element: 'physical',
  attr: 'tuneAmp',
};

function recordTuneBreak(ctx) {
  const buildSnapshot = (action) => {
    const buffsOwner = action?.ownerId ?? ctx.states.onFieldId;
    const buildMap = ctx.buildMaps[buffsOwner];
    const { buffMap } = ctx.getBuffMap({ memberId: buffsOwner, action, ignoreSpecs: true });
    const statMap = toMergedObj(buildMap, buffMap);

    const tuneAmp = action?.damage?.compressed?.mvs?.tuneAmp ?? 16;
    const element = action?.damage?.element ?? 'physical';
    const damage = runTuneFormula(statMap, tuneAmp, element);

    return {
      ...(action ?? tuneBreakAction),
      ...(action && action.damage && { damageType: action.damage.type }),
      damage: damage,
      onFieldId: ctx.states.onFieldId,
      runtime: ctx.states.runtime,
    };
  };

  // Tune break
  if (ctx.saveSnapshots) {
    ctx.snapshots.push(buildSnapshot());
  }

  // Tune response
  const { shifting } = ctx.states.tune;
  if (shifting !== 'tuneRupture' && shifting !== 'hack') return;

  for (const responseOwnerId in ctx.cache.member) {
    const { [`${shifting}Response`]: tuneResponse } = ctx.cache.member[responseOwnerId];
    if (!tuneResponse) continue;

    if (ctx.saveSnapshots) {
      const snapshot = buildSnapshot(tuneResponse);
      ctx.snapshots.push(snapshot);
    }

    // Aemeath rupturousTrail & betweenTheStars
    if (!ctx.cache.memberIds.includes(1210)) continue;
    const aemeathEffDefs = ctx.cache.member[1210].effects;
    for (const effectKey in aemeathEffDefs) {
      const effect = aemeathEffDefs[effectKey];
      if (!effect.apply) continue;

      for (const apply of effect.apply) {
        if (apply.when === 'tuneResponse') {
          runApplyEffect(ctx, effect, apply, { applier: responseOwnerId });
        };
      }
    }
  }
}

export function runTuneBreak(ctx) {
  const { onFieldId, tune } = ctx.states;

  recordTuneBreak(ctx);

  ctx.runEffects('tuneBreak', {
    ownerId: onFieldId,
    action: { key: 'system:tuneBreak' },
  });

  tune.offTune = 0;
  tune.offTuneCooldown = 6000;

  // Early exit if not inflicting tune interfered
  if (!tune.shifting) return;

  tune.interfered = tune.shifting;
  switch (tune.shifting) {
    case 'tuneRupture':
    case 'hack':
      tune.interferedTimeLeft = 8000;
      break;
    case 'tuneStrain':
      tune.interferedTimeLeft = 30000;
      tune.interferedStacks = tune.strainAppliers.size;
      delete tune.strainAppliers;
      break;
  }
  if (ctx.cache.member['1510']) tune.interferedStacks += 2;
  if (ctx.cache.member['1413']) tune.interferedStacks += 1;
  delete tune.shifting;
  delete tune.shiftingTimeLeft;
}
