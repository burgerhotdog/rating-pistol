export function fireAnomaly(ctx, action) {
  if (!action.damage) return;

  const anomalyState = ctx.states.anomaly;
  const { current, element } = anomalyState;
  if (!(current === 'shock' || current === 'corruption')) return;
  if (anomalyState.cooldown) return;

  if (ctx.saveSnapshots) {
    ctx.snapshots.push({
      ...anomalyState.snapshot,
      onFieldId: ctx.states.onFieldId,
      runtime: ctx.states.runtime,
    });
  }

  ctx.runEffects('hit', { action: { damage: { type: current, element } } });

  anomalyState.cooldown = current === 'shock' ? 1000 : 500;
  anomalyState.usesLeft--;

  if (anomalyState.usesLeft === 0) {
    anomalyState.reset();
  }
}
