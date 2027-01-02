import { GI, WW, ZZZ } from '@/data';
import {
  getParticlesBoundary,
  advanceParticles,
  fireParticles,
} from '../mechanics/particles';
import {
  getAuraBoundary,
  advanceAuraTimers,
  fireAuraTicks,
  advanceIcds,
} from '../mechanics/reactions';
import {
  advanceSourcewaterDroplets,
} from '../mechanics/sourcewater-droplets';
import {
  getNegativeStatusBoundary,
  advanceNegativeStatusTimers,
  fireNegativeStatusTicks,
} from '../mechanics/negative-status';
import {
  getTuneBoundary,
  advanceTuneTimers,
} from '../mechanics/tune-break';
import {
  advanceUnison,
  getUnisonBoundary,
  fireUnison,
} from '../mechanics/unison';
import {
  getAnomalyBoundary,
  advanceAnomalyState,
  fireAnomalyState,
} from '../mechanics/anomaly';
import {
  getDazeBoundary,
  advanceDaze,
} from '../mechanics/daze';
import {
  getEffectBoundary,
  advanceEffectTimers,
  fireEffectUses,
  fireEffectExpiries,
  fireAuraChecks,
} from './effects';
import { advanceCooldowns } from './cooldowns';
import { advanceShielded } from './shielded';

const getBoundary = (ctx) => {
  const { gameId } = ctx.cache;
  let boundary = getEffectBoundary(ctx);

  if (gameId === GI) {
    boundary = Math.min(
      boundary,
      getParticlesBoundary(ctx),
      getAuraBoundary(ctx),
    );
  }

  if (gameId === WW) {
    boundary = Math.min(
      boundary,
      getNegativeStatusBoundary(ctx),
      getTuneBoundary(ctx),
      getUnisonBoundary(ctx),
    );
  }

  if (gameId === ZZZ) {
    boundary = Math.min(
      boundary,
      getDazeBoundary(ctx),
      getAnomalyBoundary(ctx),
    );
  }

  return boundary;
};

// Advances every timer by the same step so anything firing at the end of
// the step observes a consistent state
const advanceTimers = (ctx, step) => {
  const { gameId } = ctx.cache;

  if (gameId === GI) {
    advanceParticles(ctx, step);
    advanceAuraTimers(ctx, step);
    advanceIcds(ctx, step);
    advanceSourcewaterDroplets(ctx, step);
  }

  if (gameId === WW) {
    advanceNegativeStatusTimers(ctx, step);
    advanceTuneTimers(ctx, step);
    advanceUnison(ctx, step);
  }

  if (gameId === ZZZ) {
    advanceDaze(ctx, step);
    advanceAnomalyState(ctx, step);
  }

  advanceEffectTimers(ctx, step);
  advanceCooldowns(ctx, step);
  advanceShielded(ctx, step);
};

const fireDue = (ctx) => {
  const { gameId } = ctx.cache;

  if (gameId === GI) {
    fireParticles(ctx);
    fireAuraTicks(ctx);
    fireAuraChecks(ctx);
  }

  if (gameId === WW) {
    fireNegativeStatusTicks(ctx);
    fireUnison(ctx);
  }

  if (gameId === ZZZ) {
    fireAnomalyState(ctx);
  }

  fireEffectUses(ctx);
  fireEffectExpiries(ctx);
};

export const advanceStates = (ctx, elapsed) => {
  if (!elapsed) return;

  // Interval effects that are already off cooldown fire before time passes
  fireDue(ctx);

  let remaining = elapsed;

  while (remaining > 0) {
    const step = Math.min(remaining, getBoundary(ctx));

    advanceTimers(ctx, step);
    remaining -= step;
    if (ctx.saveSnapshots) ctx.states.runtime += step;

    fireDue(ctx);
  }
};
