import {
  updateHealth,
  getTargetId,
} from '../../states'

export function handleHealth(ctx, action) {
  if (!Object.hasOwn(action, 'health')) return;

  for (const target of action.health.targets) {
    const targetId = getTargetId(ctx, target);
    updateHealth(ctx, action, targetId, action.health);
  }
}
