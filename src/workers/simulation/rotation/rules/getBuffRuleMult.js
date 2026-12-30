import { CHARACTER, GI } from '@/data';
import { getOffTuneBuildupRate } from '../mechanics/tune-break';

const handlers = {
  raiden_eyeOfStormyJudgment(_, memberId) {
    const { energy = 0 } = CHARACTER[GI][memberId];
    return energy;
  },

  neuvillette_a4(ctx) {
    const health = ctx.states.memberHealth[10000087];
    const stacks = (health - 0.3) / 0.01;
    return Math.min(stacks, 50);
  },

  arlecchino_masque(ctx) {
    return ctx.states.bondOfLife[10000096] ?? 0;
  },

  mavuika_a4(ctx) {
    const { memberEffects } = ctx.states;
    const key = ctx.cache.member[10000106].effectKeys['a4_strength'];
    const stacks = memberEffects[10000106][key]?.stacks ?? 0;
    return stacks / 20;
  },

  ifa_a1(ctx) {
    const hasC2 = ctx.hasRule('ifa_c2');

    let totalCurrNsPoints = 0;
    for (const memberIdStr in ctx.states.nightsoul) {
      const { points } = ctx.states.nightsoul[memberIdStr];
      totalCurrNsPoints += points;
    }

    let rescueEssentialsPoints = totalCurrNsPoints;
    if (hasC2) {
      rescueEssentialsPoints += 4 * Math.max(0, totalCurrNsPoints - 60);
    }

    const rescueEssentialsLimit = hasC2 ? 200 : 150;
    return Math.min(rescueEssentialsLimit, rescueEssentialsPoints);
  },

  zaniOutro(ctx) {
    return ctx.states.negativeStatuses.spectroFrazzle?.stacks ?? 0;
  },

  haloOfStarryRadiance_offTuneBuildupRate(ctx) {
    return getOffTuneBuildupRate(ctx) > 1 ? 1.25 : 1;
  },

  tuneStrain(ctx) {
    const { interfered, interferedStacks } = ctx.states.tune;
    return interfered === 'tuneStrain' ? interferedStacks : 0;
  },

  denia_tuneBreakBoost(ctx) {
    return getOffTuneBuildupRate(ctx) > 1 ? 5 : 0;
  },

  anna_tuneBreakBoost(ctx) {
    return getOffTuneBuildupRate(ctx) > 1 ? 5 : 0;
  },
};

export function getBuffRuleMult(ctx, rule, memberId) {
  const handler = handlers[rule];

  if (handler) {
    return handler(ctx, memberId);
  }
}
