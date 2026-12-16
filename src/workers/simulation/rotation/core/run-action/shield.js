import { updateShielded } from '../../states';

export function handleShield(ctx, action) {
  if (!Object.hasOwn(action, 'shield')) return;

  updateShielded(ctx, action.shield.duration);
}
