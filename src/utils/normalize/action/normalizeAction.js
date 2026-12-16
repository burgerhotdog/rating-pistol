import { CHARACTER, GI, WW } from '@/data';
import { toArray, lerp } from '@/utils';
import { normalizeActionBuff } from './buff';
import { normalizeGauge } from './gauge';
import { normalizeIcd } from './icd';
import { normalizeDuration } from './duration';
import { normalizeParticles } from './particles';

export const getCompressed = (multipliers, attr, { index, weaponRank }) => {
  const resolveScaling = (scaling) => {
    if (typeof scaling === 'number') {
      return scaling;
    }

    if (scaling.length === 2) {
      const [r1, r5] = scaling;
      return lerp(r1, r5, (weaponRank - 1) / 4);
    }

    return scaling[index];
  }

  const compressed = { mvs: {}, flat: 0, hitCount: 0 };

  for (const { flat, mv, times = 1 } of multipliers) {
    if (mv) {
      if (typeof mv === 'object' && !Array.isArray(mv)) { // dual attr scaling
        for (const [attrKey, scaling] of Object.entries(mv)) {
          compressed.mvs[attrKey] ??= 0;
          compressed.mvs[attrKey] += resolveScaling(scaling) * times;
        }
      } else { // single attr scaling
        compressed.mvs[attr] ??= 0;
        compressed.mvs[attr] += resolveScaling(mv) * times;
      }
    }

    if (flat) {
      compressed.flat += resolveScaling(flat) * times;
    }

    compressed.hitCount += times;
  }

  return compressed;
};

export function normalizeAction(gameId, rawAction, spec) {
  const { ownerId, category, index } = spec;

  const action = {
    ...rawAction,
    ownerId, category, index,
    ref: `${category}.${index}`,
    key: `${ownerId}:${category}.${index}`,
  };

  if (Object.hasOwn(action, 'buff')) {
    normalizeActionBuff(action, spec.baseMap, spec.mvIndex);
    return action;
  }

  normalizeDuration(gameId, action);
  normalizeParticles(action);

  if (action.concerto && Array.isArray(action.concerto)) {
    const [r1, r5] = action.concerto;
    action.concerto = lerp(r1, r5, (spec.weaponRank - 1) / 4);
  }

  if (action.restoreEnergy) {
    const restoreEnergy = action.restoreEnergy = { ...action.restoreEnergy };

    if (restoreEnergy.targets === '$team') {
      restoreEnergy.targets = spec.memberIds;
    } else if (restoreEnergy.targets === '$ally') {
      restoreEnergy.targets = spec.memberIds.filter((id) => id !== ownerId);
    } else {
      restoreEnergy.targets = toArray(restoreEnergy.targets ?? spec.ownerId);
    }

    if (restoreEnergy.flat && Array.isArray(restoreEnergy.flat)) {
      if (restoreEnergy.flat.length === 2) {
        const [r1, r5] = restoreEnergy.flat;
        restoreEnergy.flat = lerp(r1, r5, (spec.weaponRank - 1) / 4);
      } else {
        restoreEnergy.flat = restoreEnergy.flat[spec.mvIndex];
      }
    }
  }

  if (action.damage) {
    const damage = action.damage = { ...action.damage };

    if (action.type) {
      if (
        gameId === WW && (
          action.type === 'mid-airAttack' ||
          action.type === 'dodgeCounter'
        )
      ) {
        damage.type ??= 'basicAttack';
      } else {
        damage.type ??= action.type;
      }
    }

    if (gameId === WW && Array.isArray(damage.type)) {
      const modeIndex = CHARACTER[WW][spec.ownerId].modes.indexOf(spec.mode);
      damage.type = damage.type[modeIndex];
    }

    const isGiPhysNa =
      gameId === GI &&
      category === 'normalAttack' &&
      spec.weaponType !== 'catalyst' &&
      !(spec.weaponType === 'bow' && (action.type === 'chargedAttack' || action.damage?.type === 'chargedAttack'))

    damage.element ??= isGiPhysNa ? 'physical' : spec.charElement;

    if (damage.multipliers) {
      damage.attr ??= 'atk';
      damage.compressed = getCompressed(
        damage.multipliers,
        damage.attr,
        { index: spec.mvIndex, weaponRank: spec.weaponRank },
      );

      // hitOffsets
      if (!action.hitOffsets) {
        let offset = action.duration * 0.65;
        const hitOffsets = action.hitOffsets = [Math.round(offset)];
        let hitsLeft = damage.compressed.hitCount - 1;
        while (hitsLeft) {
          if (action.duration) {
            offset += 100;
            if (action.duration - offset <= 100) {
              action.duration += 100;
            }
          }
          hitOffsets.push(Math.round(offset));
          hitsLeft--;
        }
      }
    }

    if (gameId === GI) {
      normalizeGauge(action, spec.weaponType);
      normalizeIcd(action, spec.weaponType);
    }
  }

  if (action.healing) {
    const healing = action.healing = { ...action.healing };

    if (healing.targets === '$team') {
      healing.targets = spec.memberIds;
    } else {
      healing.targets = toArray(healing.targets ?? spec.ownerId);
    }

    healing.attr ??= 'atk';
    healing.compressed = getCompressed(
      healing.multipliers,
      healing.attr,
      { index: spec.mvIndex, weaponRank: spec.weaponRank },
    );
  }

  if (action.shield) {
    const shield = action.shield = { ...action.shield };

    shield.attr ??= 'atk';
    shield.compressed = getCompressed(
      shield.multipliers,
      shield.attr,
      { index: spec.mvIndex, weaponRank: spec.weaponRank },
    );
  }

  if (action.daze) {
    const daze = action.daze = { ...action.daze };

    daze.attr ??= 'impact';
    daze.compressed = getCompressed(
      daze.multipliers,
      daze.attr,
      { index: spec.mvIndex, weaponRank: spec.weaponRank },
    );
  }

  // Resolve inflict status $mode
  if (action.inflict?.status) {
    action.inflict = { ...action.inflict };

    const shiftMode = spec.mode;
    const isValid = (
      shiftMode === 'glacioChafe' ||
      shiftMode === 'fusionBurst' ||
      shiftMode === 'electroFlare' ||
      shiftMode === 'aeroErosion' ||
      shiftMode === 'spectroFrazzle' ||
      shiftMode === 'havocBane'
    );

    const resolveMode = (statusId) => {
      if (statusId !== '$mode') {
        return statusId;
      }

      if (isValid) {
        return shiftMode;
      }
    };

    const resolved = {};
    for (const status in action.inflict.status) {
      const resolvedStatus = resolveMode(status);
      if (!resolvedStatus) continue;
      resolved[resolvedStatus] = action.inflict.status[status];
    }

    if (Object.keys(resolved).length) {
      action.inflict.status = resolved;
    } else {
      delete action.inflict.status;
    }
  }

  // Resolve inflict shifting $mode
  if (action.inflict?.shifting === '$mode') {
    action.inflict = { ...action.inflict };

    if (
      spec.mode === 'tuneRupture' ||
      spec.mode === 'tuneStrain' ||
      spec.mode === 'hack'
    ) {
      action.inflict.shifting = spec.mode;
    } else {
      delete action.inflict.shifting;
    }
  }

  if (action.health) {
    const health = action.health = { ...action.health };

    if (health.targets === '$team') {
      health.targets = spec.memberIds;
    } else {
      health.targets = toArray(health.targets ?? spec.ownerId);
    }

    if (health.value && Array.isArray(health.value)) {
      if (health.value.length === 2) {
        const [r1, r5] = health.value;
        health.value = lerp(r1, r5, (spec.weaponRank - 1) / 4);
      } else {
        health.value = health.value[spec.mvIndex];
      }
    }
  }

  if (action.bondOfLife) {
    const bondOfLife = action.bondOfLife;

    if (bondOfLife && Array.isArray(bondOfLife)) {
      if (bondOfLife.length === 2) {
        const [r1, r5] = bondOfLife;
        action.bondOfLife = lerp(r1, r5, (spec.weaponRank - 1) / 4);
      } else {
        action.bondOfLife = bondOfLife[spec.mvIndex];
      }
    }
  }

  return action;
}
