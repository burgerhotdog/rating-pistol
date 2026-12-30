import { toMergedObj } from '@/utils';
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
    const damage = runTuneFormula(statMap, tuneAmp, element, false);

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
}

function inflictInterfered(ctx, tuneState) {
  const { shifting } = tuneState;

  if (tuneState.interfered !== shifting) {
    tuneState.resetInterfered();
  }

  tuneState.interfered = shifting;

  switch (shifting) {
    case 'tuneRupture':
    case 'hack':
      tuneState.interferedTimeLeft = 8000;
      tuneState.interferedStacks = 1;
      tuneState.ruleStacks = 0;
      break;

    case 'tuneStrain': {
      const { tuneStrainMaxStacks } = ctx.cache;

      tuneState.interferedTimeLeft = 30000;
      tuneState.interferedStacks = Math.min(tuneStrainMaxStacks, tuneState.interferedStacks + 1 + tuneState.ruleStacks);
      tuneState.ruleStacks = 0;
      break;
    }

    case 'tuneConcord': {
      tuneState.interferedTimeLeft = 30000;
      tuneState.interferedStacks = 5;
      tuneState.ruleStacks = 0;
      break;
    }
  }

  tuneState.resetShifting();
}

export function runTuneBreak(ctx) {
  const { onFieldId, tune: tuneState } = ctx.states;

  recordTuneBreak(ctx);

  ctx.runEffects('tuneBreak', {
    ownerId: onFieldId,
    action: { key: 'system:tuneBreak' },
  });

  tuneState.offTune = 0;
  tuneState.offTuneCooldown = 4000;

  if (tuneState.shifting) {
    inflictInterfered(ctx, tuneState);
  }
}
