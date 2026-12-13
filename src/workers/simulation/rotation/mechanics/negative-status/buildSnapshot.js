import { WW } from '@/data';
import { formatStr } from '@/utils';
import { getDmgAmpMult, getDefMult, getResMult } from '../../formula';

const LEVEL_MODIFIER = 3674;

const STATUSES = {
  glacioChafe: {
    element: 'glacio',
    mv: [0.245, 0.4442, 0.6434, 0.8426, 1.0417, 1.2409, 1.4401, 1.6393, 1.8385, 2.0377, 2.7169, 3.3961, 4.0753],
  },
  fusionBurst: {
    element: 'fusion',
    mv: [0.84, 1.5229, 2.2058, 2.8888, 3.5717, 4.2546, 4.9375, 5.6204, 6.3034, 6.9863, 9.3150, 11.6438, 13.9726],
  },
  electroFlare: {
    element: 'electro',
    mv: [0.5, 0.9065, 1.313, 1.7195, 2.126, 2.5325, 2.939, 3.3455, 3.752, 4.1585, 5.5447, 6.9308, 8.317],
  },
  aeroErosion: {
    element: 'aero',
    mv: [0.45, 1.125, 2.25, 3.375, 4.5, 5.625, 6.75, 7.875, 9, 10.125, 11.25, 12.375],
  },
  spectroFrazzle: {
    element: 'spectro',
    mv: [0.3, 0.5439, 0.7878, 1.0317, 1.2756, 1.5195, 1.7634, 2.0073, 2.2512, 2.4951, 3.3268, 4.1585, 4.9902],
  }
};

function damageFormula(statusState, buffMap) {
  const { key, stacks, rage } = statusState;
  const { element, mv } = STATUSES[key];

  const stackMultiplier = mv[stacks - 1] + (rage ? mv[rage - 1] : 0);

  return (
    LEVEL_MODIFIER * stackMultiplier *
    getDmgAmpMult(buffMap, [key]) *
    getDefMult(WW, buffMap) *
    getResMult(WW, element, buffMap)
  );
}

export const buildSnapshot = (ctx, statusState) => {
  const { key } = statusState;
  const { buffMap } = ctx.getBuffMap();

  return {
    id: `system:${key}`,
    ownerId: 'system',
    name: formatStr(key),
    type: 'negativeStatus',
    onFieldId: ctx.states.onFieldId,
    runtime: ctx.states.runtime,
    damageType: key,
    damage: damageFormula(statusState, buffMap),
  };
};
