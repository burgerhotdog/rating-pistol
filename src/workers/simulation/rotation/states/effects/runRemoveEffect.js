export function runRemoveEffect(state, remove = {}) {
  if (!state) return;

  const { store, effect } = state;

  state.stacks -= remove.stacks ?? state.stacks;
  if (effect.independentStacks) {
    state.independentStacks.splice(0, remove.stacks ?? state.stacks);
  }

  if (state.stacks <= 0) {
    delete store[effect.key];
    return true;
  }
}
