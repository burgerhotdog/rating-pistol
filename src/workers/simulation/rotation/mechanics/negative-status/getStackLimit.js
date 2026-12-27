const baseStackLimits = {
  glacioChafe: 10,
  fusionBurst: 10,
  electroFlare: 10,
  aeroErosion: 3,
  spectroFrazzle: 10,
  havocBane: 3,
};

export function getStackLimit(ctx, statusKey) {
  let stackLimit = baseStackLimits[statusKey];

  if (statusKey === 'aeroErosion' && ctx.hasRule('roverAero_outro')) {
    stackLimit += 3;
  }

  if (ctx.hasRule('chisa')) {
    stackLimit += 3;
  }

  if (statusKey !== 'havocBane' && ctx.hasRule('suisui')) {
    stackLimit += 3;
  }

  return stackLimit;
}
