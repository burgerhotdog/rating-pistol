import { CHARACTER, GI } from '@/data';
import { toMergedObj, getAttr } from '@/utils';

export function generateParticles(ctx, action) {
  if (!Object.hasOwn(action, 'particles')) return;
  ctx.states.particles.push({ ...action.particles, timeLeft: 1000 });
}

export function getParticlesBoundary(ctx) {
  return ctx.states.particles[0]?.timeLeft ?? Infinity;
}

export function advanceParticles(ctx, elapsed) {
  for (const particles of ctx.states.particles) {
    particles.timeLeft -= elapsed;
  }
}

function collectParticles(ctx, particles) {
  const { element, value } = particles;
  const { onFieldId } = ctx.states;
  const teamSize = ctx.cache.memberIds.length;

  function getEnergyMult(memberId) {
    const memberElem = CHARACTER[GI][memberId].element;
    const elemMult = element === 'clear' ? 2 : memberElem === element ? 3 : 1;

    if (memberId === onFieldId) return elemMult;
    switch (teamSize) {
      case 2: return elemMult * 0.8;
      case 3: return elemMult * 0.7;
      case 4: return elemMult * 0.6;
    }
  }

  for (const memberId of ctx.cache.memberIds) {
    const limit = CHARACTER[GI][memberId].energy;
    if (limit) {
      const particlesEnergyValue = value * getEnergyMult(memberId);
      const { buffMap } = ctx.getBuffMap({ memberId, resolveNow: true });
      const statMap = toMergedObj(ctx.buildMaps[memberId], buffMap);
      const energyRate = getAttr('energyRecharge%', statMap);

      const prev = ctx.states.energy[memberId];
      ctx.states.energy[memberId] = Math.min(limit, prev + particlesEnergyValue * energyRate);

      if (ctx.saveSnapshots) {
        ctx.bonusEnergy[memberId].particles += particlesEnergyValue;
      }
    }

    ctx.runEffects('collectParticles', { ownerId: memberId });
  }
}

export function fireParticles(ctx) {
  const particlesStore = ctx.states.particles;

  while (particlesStore[0]?.timeLeft <= 0) {
    const particles = particlesStore.shift();
    collectParticles(ctx, particles);
  }
}
