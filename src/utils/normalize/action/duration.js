import { CHARACTER, GI, WW, ZZZ } from '@/data';

const DEFAULTS = {
  [GI]: {
    'normalAttack': 750,
    'chargedAttack': 1000,
    'plungingAttack': 1000,
    'elementalSkill': 1000,
    'elementalBurst': 1500,
  },
  [WW]: {
    'basicAttack': 500,
    'heavyAttack': 1500,
    'mid-airAttack': 1000,
    'dodgeCounter': 1500,
    'resonanceSkill': 1000,
    'introSkill': 1000,
  },
  [ZZZ]: {
    'basicAttack': 750,
    'dodgeCounter': 1000,
    'dashAttack': 1000,
    'assistAttack': 1000,
    'specialAttack': 1000,
    'exSpecialAttack': 1000,
    'chainAttack': 2000,
  },
};

export function normalizeDuration(gameId, action) {
  if (Object.hasOwn(action, 'duration')) return;

  if (
    gameId === GI &&
    action.type === 'elementalBurst' &&
    CHARACTER[GI][action.ownerId]?.quality === 5
  ) {
    action.duration = 2000;
    return;
  }

  action.duration = DEFAULTS[gameId][action.type] ?? 0;
}
