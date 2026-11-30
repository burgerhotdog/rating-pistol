import { auraCheck } from '../aura';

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
    let key;
    switch (auraElement) {
      case 'pyro':
        key = '10000043.10000043:effect12';
        break;
      case 'hydro':
        key = '10000043.10000043:effect13';
        break;
      case 'electro':
        key = '10000043.10000043:effect14';
        break;
      case 'cryo':
        key = '10000043.10000043:effect15';
        break;
    }

    ctx.runCommands([{ type: 'apply', key }], 10000043, 10000043);
  }
}
