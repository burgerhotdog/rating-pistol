export function getAnomalyBoundary(ctx) {
  const anomalyStore = ctx.states.anomaly;
  let boundary = Infinity;

  boundary = Math.min(boundary, anomalyStore.cooldown);
  boundary = Math.min(boundary, anomalyStore.timeLeft);

  return boundary;
}

export function advanceAnomalyState(ctx, step) {
  const anomalyStore = ctx.states.anomaly;

  anomalyStore.cooldown -= step;
  anomalyStore.timeLeft -= step;
}

export function fireAnomalyState(ctx) {
  const anomalyStore = ctx.states.anomaly;

  if (anomalyStore.current === 'burn' && anomalyStore.cooldown === 0) {
    // burn tick
    anomalyStore.usesLeft--;
    anomalyStore.cooldown = 500;
  }

  if (anomalyStore.usesLeft === 0 || anomalyStore.timeLeft === 0) {
    // if freeze, do shatter tick
    anomalyStore.current = null;
    anomalyStore.usesLeft = 0;
    anomalyStore.cooldown = 0;
    anomalyStore.ownerId = null;
  }
}
