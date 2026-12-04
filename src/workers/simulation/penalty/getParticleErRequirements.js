export function getParticleErRequirements(cache, bonusEnergy) {
  const requirements = {};

  for (const memberId of cache.memberIds) {
    const { energy } = cache.member[memberId];
    if (!energy) continue;

    const { particles, flat } = bonusEnergy[memberId];
    const remaining = Math.max(energy - flat, 0);

    requirements[memberId] = remaining === 0
      ? 1
      : particles > 0 ? Math.max(1, remaining / particles) : Infinity;
  }

  return requirements;
}
