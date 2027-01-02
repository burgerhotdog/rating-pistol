import { ZZZ } from '@/data';
import { getAttr, toStatMap } from '@/utils';

const STUN_MULTIPLIER = 0.5;

export function calcStunMult(ctx, action) {
  if (!ctx.states.daze.stunned) return 1;

  const { buffMap } = ctx.getBuffMap({ memberId: action.ownerId, action, resolveNow: true });
  const statMap = toStatMap(ZZZ, ctx.buildMaps[action.ownerId], buffMap);

  return 1 + STUN_MULTIPLIER + getAttr('stunMultiplier%', statMap);
}
