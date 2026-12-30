export function resetAnomaly(ctx) {
  const anomalyStore = ctx.states.anomaly;

  anomalyStore.current = null;
  anomalyStore.element = null;
  anomalyStore.timeLeft = 0;
  anomalyStore.usesLeft = 0;
  anomalyStore.cooldown = 0;
  anomalyStore.ratio = null;
  anomalyStore.snapshot = null;
  anomalyStore.shatterTimer = null;
}
