import { auraCheck } from './aura';

export function absorbElement(ctx, state) {
  const { effect } = state;

  const auraElement = auraCheck(ctx, effect.ownerId);

  if (!auraElement) {
    state.absorbElement = null;
    state.absorbCooldown = 300;
    return;
  }

  state.absorbElement = auraElement;
  state.absorbCooldown = null;

  if (
    effect.ownerId === 10000043 &&
    effect.ref === 'burst_dotAbsorption' &&
    ctx.hasRule('sucrose_c6')
  ) {
    const key = ctx.cache.member[10000043].effectKeys[`c6_${auraElement}`];
    ctx.runCommands([{ type: 'apply', key }], 10000043, 10000043);
  }
}
