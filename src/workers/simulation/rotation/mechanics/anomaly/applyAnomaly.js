const LIMIT = 3000;

const HANDLERS = {
  physical(ctx, action) {
    const anomalyStore = ctx.states.anomaly;

    ctx.runEffects('anomaly', { action, anomaly: { type: 'assault' } });

    anomalyStore.current = 'flinch';
    anomalyStore.timeLeft = 10000;
  },

  ice(ctx, action) {
    const anomalyStore = ctx.states.anomaly;

    ctx.runEffects('anomaly', { action, anomaly: { type: 'freeze' } });

    anomalyStore.current = 'freeze';
    anomalyStore.timeLeft = 10000;
    anomalyStore.ownerId = action.ownerId;
  },

  fire(ctx, action) {
    const anomalyStore = ctx.states.anomaly;

    ctx.runEffects('anomaly', { action, anomaly: { type: 'burn' } });

    anomalyStore.current = 'burn';
    anomalyStore.timeLeft = 10000;
    anomalyStore.cooldown = 500;
    anomalyStore.ownerId = action.ownerId;
  },

  electric(ctx, action) {
    const anomalyStore = ctx.states.anomaly;

    ctx.runEffects('anomaly', { action, anomaly: { type: 'shock' } });

    anomalyStore.current = 'shock';
    anomalyStore.timeLeft = 10000;
    anomalyStore.usesLeft = 10;
    anomalyStore.ownerId = action.ownerId;
  },

  ether(ctx, action) {
    const anomalyStore = ctx.states.anomaly;

    ctx.runEffects('anomaly', { action, anomaly: { type: 'corruption' } });

    anomalyStore.current = 'corruption';
    anomalyStore.timeLeft = 10000;
    anomalyStore.usesLeft = 20;
    anomalyStore.ownerId = action.ownerId;
  },
};

function handleDisorder(ctx, action) {
  const anomalyStore = ctx.states.anomaly;
  ctx.runEffects('anomaly', { action, anomaly: { type: 'disorder' } });

  anomalyStore.current = null;
  anomalyStore.timeLeft = 0;
  anomalyStore.usesLeft = 0;
  anomalyStore.cooldown = 0;
  anomalyStore.ownerId = null;
}

export function applyAnomaly(ctx, action) {
  const anomalyStore = ctx.states.anomaly;
  const buildupState = anomalyStore.buildup;
  const element = action.damage?.element;
  const buildup = action.anomaly;
  if (!buildup) return;

  if (buildupState[element] !== LIMIT) {
    buildupState[element] = Math.min(LIMIT, (buildupState[element] ?? 0) + buildup);
    return;
  }
  buildupState[element] = 0;

  if (anomalyStore.current) {
    handleDisorder(ctx, action);
  }

  HANDLERS[element](ctx, action);
}
