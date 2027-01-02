import { ZZZ } from '@/data';
import { getAttr, toStatMap } from '@/utils';

function getDazeMv(action, hitIndex) {
  const { multipliers } = action.daze;

  let hitCount = 0;
  for (const { mv, times = 1 } of multipliers) {
    if (hitCount === hitIndex) return mv;
    hitCount += times;
  }
}

function getStunGaugeToInflict(ctx, dazeMv, statMap) {
  const impact = getAttr('impact', statMap);
  const flinchMult = ctx.states.anomaly.current === 'flinch' ? 1.1 : 1;

  return (
    impact * dazeMv *
    (1 + getAttr('daze%', statMap)) *
    flinchMult
  );
}

export function inflictDaze(ctx, action, hitIndex) {
  if (!action.daze) return;

  const dazeState = ctx.states.daze;
  if (dazeState.stunned) return;

  const dazeMv = getDazeMv(action, hitIndex);

  const { buffMap } = ctx.getBuffMap({ memberId: action.ownerId, action, resolveNow: true });
  const statMap = toStatMap(ZZZ, ctx.buildMaps[action.ownerId], buffMap);
  const gauge = getStunGaugeToInflict(ctx, dazeMv, statMap);

  dazeState.inflictDaze(gauge);

  if (dazeState.isGaugeFull()) {
    dazeState.setStunned();
  }
}