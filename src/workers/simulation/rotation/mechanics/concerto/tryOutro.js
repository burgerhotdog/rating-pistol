const outroAction = {
  name: 'Outro Skill',
  type: 'outroSkill',
};

export function tryOutro(ctx, memberId) {
  const canOutro = ctx.states.concerto[memberId] === 100;

  if (!ctx.states.unison[memberId].timeLeft) {
    ctx.states.concerto[memberId] = 0;
  }

  if (canOutro) {
    ctx.runAction({ ...outroAction, ownerId: memberId });
  }
}
