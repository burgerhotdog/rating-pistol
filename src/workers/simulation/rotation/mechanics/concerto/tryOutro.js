function hasEnoughConcerto(ctx, memberId) {
  return ctx.states.concerto[memberId] === 100;
}

export function tryOutro(ctx, memberId) {
  if (!hasEnoughConcerto(ctx, memberId)) return;

  ctx.states.concerto[memberId] = 0;

  return true;
}
