import { CHARACTER, GI } from '@/data';

export function handleRestoreEnergy(ctx, action) {
  if (!Object.hasOwn(action, 'restoreEnergy')) return;

  const { targets, flat = 0, erScaled = 0, critScaled } = action.restoreEnergy;

  // Crit scaled energy depends on the tested build, so it is resolved later in the duration getters
  const critScaledEntry = critScaled && {
    ownerId: action.ownerId,
    flat,
    erScaled,
    buffMap: ctx.getBuffMap({ memberId: action.ownerId, action, ignoreSpecs: true }).buffMap,
  };

  for (const target of targets) {
    const targetId = target === '$onField' ? ctx.states.onFieldId : target;

    if (ctx.saveSnapshots) {
      const memberBonusEnergy = ctx.bonusEnergy[targetId];

      if (critScaledEntry) {
        memberBonusEnergy.critScaled.push(critScaledEntry);
      } else {
        memberBonusEnergy.flat += flat;
        memberBonusEnergy.erScaled += erScaled;
      }
    }

    if (erScaled) {
      ctx.runEffects('restoreEnergy', { ownerId: targetId, action });
    }
  }
}
