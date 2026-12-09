export function failsNeedsState(ctx, action) {
  if (!Object.hasOwn(action, 'needsState')) return;

  const effectRef = action.needsState;

  for (const stateKey in ctx.states.globalEffects) {
    const { effect } = ctx.states.globalEffects[stateKey];

    if (
      effect.ownerId === action.ownerId &&
      effect.ref === effectRef
    ) return;
  }

  for (const memberId in ctx.states.memberEffects) {
    for (const stateKey in ctx.states.memberEffects[memberId]) {
      const { effect } = ctx.states.memberEffects[memberId][stateKey];

      if (
        effect.ownerId === action.ownerId &&
        effect.ref === effectRef
      ) return;
    }
  }

  return true;
}
