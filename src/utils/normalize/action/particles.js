import { CHARACTER, GI } from '@/data';

export function normalizeParticles(action) {
  if (!Object.hasOwn(action, 'particles')) return;

  if (typeof action.particles === 'number') {
    action.particles = {
      element: CHARACTER[GI][action.ownerId].element,
      value: action.particles,
    };
    return;
  }

  if (Object.hasOwn(action.particles, 'element')) return;

  action.particles = {
    element: CHARACTER[GI][action.ownerId].element,
    ...action.particles,
  };
}
