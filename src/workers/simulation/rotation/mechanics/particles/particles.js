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
  const teamSize = ctx.cache.memberIds.length;
  const { onFieldId, runtime, energy: energyStore } = ctx.states;
  const { element, value } = particles;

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
    if (!Object.hasOwn(CHARACTER[GI][memberId], 'energy')) continue;

    const maxEnergy = CHARACTER[GI][memberId].energy;
    const prev = energyStore[memberId];

    const energyValue = value * getEnergyMult(memberId);

    const { buffMap } = ctx.getBuffMap({ memberId, resolveNow: true });
    const statMap = toMergedObj(ctx.buildMaps[memberId], buffMap);
    const energyRate = getAttr('energyRecharge%', statMap);

    energyStore[memberId] = Math.min(maxEnergy, prev + energyValue * energyRate);

    if (ctx.saveSnapshots) {
      ctx.energyRecord[memberId].push({
        runtime,
        type: 'mv',
        value: energyValue,
        energyRate,
      });
    }
  }

  ctx.runEffects('collectParticles', { ownerId: onFieldId });
}

export function fireParticles(ctx) {
  const particlesStore = ctx.states.particles;

  while (particlesStore[0]?.timeLeft <= 0) {
    const particles = particlesStore.shift();
    collectParticles(ctx, particles);
  }
}
