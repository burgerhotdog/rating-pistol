export function getAnomalyBoundary(ctx) {
  const { cooldown, timeLeft, shatterTimer } = ctx.states.anomaly;
  let boundary = Infinity;

  boundary = Math.min(boundary, cooldown > 0 ? cooldown : Infinity);
  boundary = Math.min(boundary, timeLeft > 0 ? timeLeft : Infinity);
  boundary = Math.min(boundary, shatterTimer > 0 ? shatterTimer : Infinity);

  return boundary;
}

export function advanceAnomalyState(ctx, step) {
  const anomalyState = ctx.states.anomaly;

  if (anomalyState.cooldown) {
    anomalyState.cooldown = Math.max(0, anomalyState.cooldown - step);
  }

  if (anomalyState.timeLeft) {
    anomalyState.timeLeft = Math.max(0, anomalyState.timeLeft - step);
  }

  if (anomalyState.shatterTimer) {
    anomalyState.shatterTimer = Math.max(0, anomalyState.shatterTimer - step);
  }
}

export function fireAnomalyState(ctx) {
  const anomalyState = ctx.states.anomaly;

  if (anomalyState.current === 'burn' && anomalyState.cooldown === 0) {
    if (ctx.saveSnapshots) {
      ctx.snapshots.push({
        ...anomalyState.snapshot,
        onFieldId: ctx.states.onFieldId,
        runtime: ctx.states.runtime,
      });
    }

    ctx.runEffects('hit', { action: { damage: { type: 'burn', element: 'fire' } } });

    anomalyState.cooldown = 500;
  }

  if (anomalyState.shatterTimer === 0) {
    if (ctx.saveSnapshots) {
      ctx.snapshots.push({
        ...anomalyState.snapshot,
        onFieldId: ctx.states.onFieldId,
        runtime: ctx.states.runtime,
      });
    }

    ctx.runEffects('hit', { action: { damage: { type: 'shatter', element: 'ice' } } });

    anomalyState.shatterTimer = null;
  }

  if (anomalyState.timeLeft === 0) {
    anomalyState.reset();
  }
}
