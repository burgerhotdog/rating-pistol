export function getAnomalyBoundary(ctx) {
  const { cooldown, timeLeft, flinch, frostbite } = ctx.states.anomaly;
  let boundary = Infinity;

  boundary = Math.min(boundary, cooldown > 0 ? cooldown : Infinity);
  boundary = Math.min(boundary, timeLeft > 0 ? timeLeft : Infinity);
  boundary = Math.min(boundary, flinch > 0 ? flinch : Infinity);
  boundary = Math.min(boundary, frostbite > 0 ? frostbite : Infinity);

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

  if (anomalyStore.flinch) {
    anomalyStore.flinch = Math.max(0, anomalyStore.flinch - step);
  }

  if (anomalyStore.frostbite) {
    anomalyStore.frostbite = Math.max(0, anomalyStore.frostbite - step);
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

    ctx.runEffects('hit', { action: { damage: { type: 'burn', element: 'fire' } } })

    anomalyStore.cooldown = 500;
  }

  if (anomalyStore.timeLeft === 0) {
    // if freeze, do shatter tick
    anomalyStore.current = null;
    anomalyStore.element = null;
    anomalyStore.timeLeft = 0;
    anomalyStore.usesLeft = 0;
    anomalyStore.cooldown = 0;
    anomalyStore.ratio = null;
    anomalyStore.snapshot = null;
  }
}
