import { resetAnomaly } from './resetAnomaly';

export function fireAnomaly(ctx, action) {
  if (!Object.hasOwn(action, 'damage')) return;
  const anomalyStore = ctx.states.anomaly;
  const { current, element } = anomalyStore;
  if (!(current === 'shock' || current === 'corruption')) return;
  if (anomalyStore.cooldown) return;

  if (ctx.saveSnapshots) {
    ctx.snapshots.push({
      ...anomalyStore.snapshot,
      onFieldId: ctx.states.onFieldId,
      runtime: ctx.states.runtime,
    });
  }

  ctx.runEffects('hit', { action: { damage: { type: current, element } } });

  anomalyStore.cooldown = current === 'shock' ? 1000 : 500;
  anomalyStore.usesLeft--;

  if (anomalyStore.usesLeft === 0) {
    resetAnomaly(ctx);
  }
}
