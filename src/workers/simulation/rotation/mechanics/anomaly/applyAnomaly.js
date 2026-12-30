import { buildSnapshot } from './buildSnapshot';
import { buildSnapshotDisorder } from './buildSnapshotDisorder';
import { resetAnomaly } from './resetAnomaly';

const LIMIT = 3000;

function getRatio(memberBuildup) {
  const ratio = {};

  for (const member in memberBuildup) {
    ratio[member] = memberBuildup[member] / LIMIT;
  }

  return ratio;
}

const HANDLERS = {
  physical(ctx, action) {
    const anomalyStore = ctx.states.anomaly;
    anomalyStore.snapshot = buildSnapshot(ctx, 'assault', 'physical', anomalyStore.ratio);
    if (ctx.saveSnapshots) {
      ctx.snapshots.push(anomalyStore.snapshot);
    }
    ctx.runEffects('anomaly', { action, anomaly: { type: 'assault' } });

    anomalyStore.current = 'flinch';
    anomalyStore.element = 'physical';
    anomalyStore.timeLeft = 10000;
    anomalyStore.usesLeft = Infinity;

    ctx.runEffects('hit', { action: { damage: { type: 'assault', element: 'physical' } } });
  },

  ice(ctx, action) {
    const anomalyStore = ctx.states.anomaly;
    anomalyStore.snapshot = buildSnapshot(ctx, 'shatter', 'ice', anomalyStore.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'freeze' } });

    anomalyStore.current = 'frostbite';
    anomalyStore.element = 'ice';
    anomalyStore.timeLeft = 10000;
    anomalyStore.usesLeft = Infinity;
    anomalyStore.shatterTimer = 3000;
  },

  fire(ctx, action) {
    const anomalyStore = ctx.states.anomaly;
    anomalyStore.snapshot = buildSnapshot(ctx, 'burn', 'fire', anomalyStore.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'burn' } });

    anomalyStore.current = 'burn';
    anomalyStore.element = 'fire';
    anomalyStore.timeLeft = 10000;
    anomalyStore.usesLeft = Infinity;
    anomalyStore.cooldown = 500;
  },

  electric(ctx, action) {
    const anomalyStore = ctx.states.anomaly;
    anomalyStore.snapshot = buildSnapshot(ctx, 'shock', 'electric', anomalyStore.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'shock' } });

    anomalyStore.current = 'shock';
    anomalyStore.element = 'electric';
    anomalyStore.timeLeft = 10000;
    anomalyStore.usesLeft = 10;
  },

  ether(ctx, action) {
    const anomalyStore = ctx.states.anomaly;
    anomalyStore.snapshot = buildSnapshot(ctx, 'corruption', 'ether', anomalyStore.ratio);
    ctx.runEffects('anomaly', { action, anomaly: { type: 'corruption' } });

    anomalyStore.current = 'corruption';
    anomalyStore.element = 'ether';
    anomalyStore.timeLeft = 10000;
    anomalyStore.usesLeft = 20;
  },
};

function handleDisorder(ctx, action) {
  const anomalyStore = ctx.states.anomaly;

  if (ctx.saveSnapshots) {
    ctx.snapshots.push(buildSnapshotDisorder(ctx, anomalyStore.snapshot, anomalyStore.element, anomalyStore.timeLeft));
  }

  ctx.runEffects('anomaly', { action, anomaly: { type: 'disorder' } });

  resetAnomaly(ctx);
}

export function applyAnomaly(ctx, action) {
  const anomalyStore = ctx.states.anomaly;
  const buildupState = anomalyStore.buildup;
  const element = action.damage?.element;
  const buildup = action.anomaly;
  if (!buildup) return;

  if ((buildupState[element]?.total ?? 0) < LIMIT) {
    buildupState[element] ??= { member: {}, total: 0 };
    const buildupAvailable = LIMIT - buildupState[element].total;
    const buildupApplied = Math.min(buildupAvailable, buildup);

    buildupState[element].member[action.ownerId] ??= 0;
    buildupState[element].member[action.ownerId] += buildupApplied;
    buildupState[element].total += buildupApplied;
    return;
  }

  if (anomalyStore.element && anomalyStore.element !== element) {
    handleDisorder(ctx, action);
  }

  anomalyStore.ratio = getRatio(anomalyStore.buildup[element].member);
  anomalyStore.buildup[element] = { member: {}, total: 0 };

  HANDLERS[element](ctx, action);
}
