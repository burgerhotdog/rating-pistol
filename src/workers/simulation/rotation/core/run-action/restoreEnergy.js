import { CHARACTER, GI } from '@/data';

export function handleRestoreEnergy(ctx, action) {
  if (!Object.hasOwn(action, 'restoreEnergy')) return;

  const { targets, particles, element, flat = 0, erScaled = 0, critScaled } = action.restoreEnergy;

  // Crit scaled energy depends on the tested build, so it is resolved later in the duration getters
  const critScaledEntry = critScaled && {
    ownerId: action.ownerId,
    flat,
    erScaled,
    buffMap: ctx.getBuffMap({ memberId: action.ownerId, action, ignoreSpecs: true }).buffMap,
  };

  if (flat || erScaled || critScaled) {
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

  if (particles) {
    const particleElem = element ?? CHARACTER[GI][action.ownerId].element;
    const { onFieldId } = ctx.states;
    const teamSize = ctx.cache.memberIds.length;

    function getEnergyMult(memberId) {
      const memberElem = CHARACTER[GI][memberId].element;
      const elemMult = particleElem === 'clear' ? 2 : memberElem === particleElem ? 3 : 1;

      if (memberId === onFieldId) return elemMult;
      switch (teamSize) {
        case 2: return elemMult * 0.8;
        case 3: return elemMult * 0.7;
        case 4: return elemMult * 0.6;
      }
    }

    for (const memberId of ctx.cache.memberIds) {
      if (ctx.saveSnapshots) {
        const energyMult = getEnergyMult(memberId);
        ctx.bonusEnergy[memberId].erScaled += particles * energyMult;
      }

      ctx.runEffects('particlesUpdate', { ownerId: memberId, action });
    }
  }
}
