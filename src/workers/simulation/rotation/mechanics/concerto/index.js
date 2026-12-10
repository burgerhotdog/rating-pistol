export function handleConcerto(ctx, action) {
  if (!Object.hasOwn(action, 'concerto')) return;

  const concertoStore = ctx.states.concerto;

  const prev = concertoStore[action.ownerId];
  const next = Math.max(0, Math.min(100, prev + action.concerto));

  concertoStore[action.ownerId] = next;
}
