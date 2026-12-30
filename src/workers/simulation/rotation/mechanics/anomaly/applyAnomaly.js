import { buildSnapshot } from './buildSnapshot';
import { buildSnapshotDisorder } from './buildSnapshotDisorder';

const HANDLERS = {
  physical(ctx, action) {
    const anomalyState = ctx.states.anomaly;
    anomalyState.snapshot = buildSnapshot(ctx, 'assault', 'physical', anomalyState.ratio);
    if (ctx.saveSnapshots) {
      ctx.snapshots.push(anomalyState.snapshot);
    }
    ctx.runEffects('anomaly', { action, anomaly: { type: 'assault' } });

    anomalyState.current = 'flinch';
    anomalyState.element = 'physical';
    anomalyState.timeLeft = 10000;
    anomalyState.usesLeft = Infinity;

    ctx.runEffects('hit', { action: { damage: { type: 'assault', element: 'physical' } } });
  },

  ice(ctx, action) {
    const anomalyState = ctx.states.anomaly;
    anomalyState.snapshot = buildSnapshot(ctx, 'shatter', 'ice', anomalyState.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'freeze' } });

    anomalyState.current = 'frostbite';
    anomalyState.element = 'ice';
    anomalyState.timeLeft = 10000;
    anomalyState.usesLeft = Infinity;
    anomalyState.shatterTimer = 3000;
  },

  fire(ctx, action) {
    const anomalyState = ctx.states.anomaly;
    anomalyState.snapshot = buildSnapshot(ctx, 'burn', 'fire', anomalyState.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'burn' } });

    anomalyState.current = 'burn';
    anomalyState.element = 'fire';
    anomalyState.timeLeft = 10000;
    anomalyState.usesLeft = Infinity;
    anomalyState.cooldown = 500;
  },

  electric(ctx, action) {
    const anomalyState = ctx.states.anomaly;
    anomalyState.snapshot = buildSnapshot(ctx, 'shock', 'electric', anomalyState.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'shock' } });

    anomalyState.current = 'shock';
    anomalyState.element = 'electric';
    anomalyState.timeLeft = 10000;
    anomalyState.usesLeft = 10;
  },

  ether(ctx, action) {
    const anomalyState = ctx.states.anomaly;
    anomalyState.snapshot = buildSnapshot(ctx, 'corruption', 'ether', anomalyState.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'corruption' } });

    anomalyState.current = 'corruption';
    anomalyState.element = 'ether';
    anomalyState.timeLeft = 10000;
    anomalyState.usesLeft = 20;
  },
};

function handleDisorder(ctx, action) {
  const anomalyState = ctx.states.anomaly;

  if (ctx.saveSnapshots) {
    ctx.snapshots.push(buildSnapshotDisorder(ctx, anomalyState.snapshot, anomalyState.element, anomalyState.timeLeft));
  }

  ctx.runEffects('anomaly', { action, anomaly: { type: 'disorder' } });

  anomalyState.reset();
}

export function applyAnomaly(ctx, action) {
  if (!action.anomaly) return;

  const anomalyState = ctx.states.anomaly;
  const element = action.damage?.element;

  if (!anomalyState.isBuildupFull(element)) {
    anomalyState.applyBuildup(element, action.ownerId, action.anomaly);
    return;
  }

  if (anomalyState.current && anomalyState.element !== element) {
    handleDisorder(ctx, action);
  }

  anomalyState.setRatio(element);
  anomalyState.resetBuildup(element);

  HANDLERS[element](ctx, action);
}
