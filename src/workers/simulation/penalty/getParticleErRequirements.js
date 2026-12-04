export function getParticleErRequirements(cache, bonusEnergy) {
  const requirements = {};

  for (const memberId of cache.memberIds) {
    const { energy } = cache.member[memberId];
    if (!energy) continue;

    const { particles, flat } = bonusEnergy[memberId];
    const remaining = Math.max(0, energy - flat);

    if (remaining === 0) {
      requirements[memberId] = 1;
      continue;
    }

    requirements[memberId] = particles > 0
      ? Math.max(1, remaining / particles)
      : Infinity;
  }

  return requirements;
}
