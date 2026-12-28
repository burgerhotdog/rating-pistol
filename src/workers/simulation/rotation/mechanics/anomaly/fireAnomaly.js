export function fireAnomaly(ctx, action) {
  if (!Object.hasOwn(action, 'damage')) return;
  const anomalyStore = ctx.states.anomaly;
  const { current } = anomalyStore;
  if (!(current === 'shock' || current === 'corruption')) return;
  if (anomalyStore.cooldown) return;

  if (ctx.saveSnapshots) {
    ctx.snapshots.push({
      ...anomalyStore.snapshot,
      onFieldId: ctx.states.onFieldId,
      runtime: ctx.states.runtime,
    });
  }

  ctx.runEffects('hit', { action: { damage: { type: current, element: current === 'shock' ? 'electric' : 'ether' } } });

  anomalyStore.cooldown = current === 'shock' ? 1000 : 500;
  anomalyStore.usesLeft--;

  if (anomalyStore.usesLeft === 0) {
    anomalyStore.current = null;
    anomalyStore.element = null;
    anomalyStore.timeLeft = 0;
    anomalyStore.usesLeft = 0;
    anomalyStore.cooldown = 0;
    anomalyStore.ratio = null;
    anomalyStore.snapshot = null;
  }
}
