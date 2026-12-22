export function tryOutro(ctx, memberId) {
  const canOutro = ctx.states.concerto[memberId] === 100;

  if (!ctx.states.unison[memberId].timeLeft) {
    ctx.states.concerto[memberId] = 0;
  }

  if (canOutro) {
    const action = ctx.cache.member[memberId].actions['outroSkill.0'];
    ctx.runAction(action);
  }
}
