import { updateHealth, getTargetId } from '../../states'

export function handleHealth(ctx, action) {
  if (!Object.hasOwn(action, 'health')) return;

  switch (action.health.targets) {
    case undefined:
      updateHealth(ctx, action.ownerId, action.health, action);
      break;

    case '$team':
      for (const memberId of ctx.cache.memberIds) {
        updateHealth(ctx, memberId, action.health, action);
      }
      break;

    case '$ally':
      for (const memberId of ctx.cache.memberIds) {
        if (memberId === action.ownerId) continue;
        updateHealth(ctx, memberId, action.health, action);
      }
      break;

    case '$onField':
      updateHealth(ctx, ctx.states.onFieldId, action.health, action);
      break;
  }

  for (const target of action.health.targets) {
    const targetId = getTargetId(ctx, target);
    updateHealth(ctx, targetId, action.health, action);
  }
}
