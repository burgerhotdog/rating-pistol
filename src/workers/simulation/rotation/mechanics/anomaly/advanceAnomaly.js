import { resetAnomaly } from "./resetAnomaly";

export function getAnomalyBoundary(ctx) {
  const { cooldown, timeLeft, shatterTimer } = ctx.states.anomaly;
  let boundary = Infinity;

  boundary = Math.min(boundary, cooldown > 0 ? cooldown : Infinity);
  boundary = Math.min(boundary, timeLeft > 0 ? timeLeft : Infinity);
  boundary = Math.min(boundary, shatterTimer > 0 ? shatterTimer : Infinity);

  return boundary;
}

export function advanceAnomalyState(ctx, step) {
  const anomalyStore = ctx.states.anomaly;

  if (anomalyStore.cooldown) {
    anomalyStore.cooldown = Math.max(0, anomalyStore.cooldown - step);
  }

  if (anomalyStore.timeLeft) {
    anomalyStore.timeLeft = Math.max(0, anomalyStore.timeLeft - step);
  }

  if (anomalyStore.shatterTimer) {
    anomalyStore.shatterTimer = Math.max(0, anomalyStore.shatterTimer - step);
  }
}

export function fireAnomalyState(ctx) {
  const anomalyStore = ctx.states.anomaly;

  if (anomalyStore.current === 'burn' && anomalyStore.cooldown === 0) {
    if (ctx.saveSnapshots) {
      ctx.snapshots.push({
        ...anomalyStore.snapshot,
        onFieldId: ctx.states.onFieldId,
        runtime: ctx.states.runtime,
      });
    }

    ctx.runEffects('hit', { action: { damage: { type: 'burn', element: 'fire' } } });

    anomalyStore.cooldown = 500;
  }

  if (anomalyStore.shatterTimer === 0) {
    if (ctx.saveSnapshots) {
      ctx.snapshots.push({
        ...anomalyStore.snapshot,
        onFieldId: ctx.states.onFieldId,
        runtime: ctx.states.runtime,
      });
    }

    ctx.runEffects('hit', { action: { damage: { type: 'shatter', element: 'ice' } } });

    anomalyStore.shatterTimer = null;
  }

  if (anomalyStore.timeLeft === 0) {
    resetAnomaly(ctx);
  }
}
