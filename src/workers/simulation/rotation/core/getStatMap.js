import { GI, WW } from '@/data';
import { getAttr, toMergedObj, toStatMap, resolveSpecs } from '@/utils';
import { getBuffRuleMult } from '../rules';

export const getBuffMap = (ctx, options = {}) => {
  // snapshot: 'frozen' skips buffs flagged `snapshot: false`; 'live' includes only those
  const { memberId, action = {}, ignoreSpecs, resolveNow, snapshot } = options;
  const { gameId } = ctx.cache;
  const buildMap = ctx.buildMaps[memberId] ?? {};
  const buffMap = {};
  const buffSpecs = [];

  function addToBuffSpecs(buff, buffMult) {
    const { specs = {} } = buff;

    buffSpecs.push({ specs, buffMult });
  };

  function getSpecsSourceMap(memberId) {
    const sourceBuildMap = ctx.buildMaps[memberId];
    const { buffMap } = getBuffMap(ctx, { memberId, ignoreSpecs: true });
    return { buildMap: sourceBuildMap, statMap: toStatMap(gameId, sourceBuildMap, buffMap) };
  }

  function processState(state) {
    if (!state.effect.buff) return;
    if (state.buffCooldown) return;

    const { effect, stacks, store } = state;

    // Global effects (enemy debuffs) are never snapshotted
    const isGlobal = store === ctx.states.globalEffects;

    // Only the first buff whose filter passes is used
    const buff = effect.buff.find((candidate) => {
      const isLiveOnly = candidate.snapshot === false || isGlobal;
      if (snapshot === 'frozen' && isLiveOnly) return false;
      if (snapshot === 'live' && !isLiveOnly) return false;

      if (candidate.field) {
        const ownerField = effect.ownerId === ctx.states.onFieldId ? 'onField' : 'offField';
        if (candidate.field !== ownerField) return false;
      }

      return ctx.runFilter(candidate.filter, effect.ownerId, { action }, memberId);
    });
    if (!buff) return;

    const buffMult = stacks * (effect.chance ?? 1) * (getBuffRuleMult(ctx, buff.rule, memberId) ?? 1);

    if (buff.stats) {
      for (const stat in buff.stats) {
        buffMap[stat] = (buffMap[stat] ?? 0) + buff.stats[stat] * buffMult;
      }
    }

    if (buff.specs && !ignoreSpecs) {
      // Specs normally scale off the effect owner's stat map, but specsSource: '$storeOwner'
      // flags buffs (e.g. Pact of Neonlight Leap) that should scale off the recipient instead
      const specsOwnerId = buff.specsSource === '$storeOwner' ? memberId : effect.ownerId;

      if (specsOwnerId === ctx.specId && !resolveNow) {
        addToBuffSpecs(buff, buffMult);
        return;
      }

      const specsSource = getSpecsSourceMap(specsOwnerId);
      const resolvedStatMap = resolveSpecs(buff.specs, specsSource.statMap, specsSource.buildMap);

      for (const stat in resolvedStatMap) {
        buffMap[stat] = (buffMap[stat] ?? 0) + resolvedStatMap[stat] * buffMult;
      }
    }
  }

  for (const key in ctx.states.globalEffects) {
    processState(ctx.states.globalEffects[key]);
  }
  for (const key in ctx.states.memberEffects[memberId]) {
    processState(ctx.states.memberEffects[memberId][key]);
  }

  if (snapshot !== 'frozen') {
    if (gameId === GI) {
      const { superconduct, stellarConduct, stellarSwirl } = ctx.states.aura;
      if (superconduct || stellarConduct) {
        buffMap['physicalResReduction%'] = (buffMap['physicalResReduction%'] ?? 0) + 0.4;
      }

      if (stellarConduct) {
        const { bonus } = stellarConduct;
        buffMap['cryoDmgBonus%'] = (buffMap['cryoDmgBonus%'] ?? 0) + bonus;
        buffMap['electroDmgBonus%'] = (buffMap['electroDmgBonus%'] ?? 0) + bonus;
      }

      if (stellarSwirl?.wanderingVortex) {
        buffMap['anemoResReduction%'] = (buffMap['anemoResReduction%'] ?? 0) + 0.35;
      }
    }

    if (gameId === WW) {
      const { havocBane } = ctx.states.negativeStatuses;
      if (havocBane) {
        const { stacks } = havocBane;
        buffMap['defReduction%'] = (buffMap['defReduction%'] ?? 0) + 0.02 * stacks;
      }

      const tuneStrainStacks = ctx.states.tune.interferedStacks;
      if (tuneStrainStacks) {
        const tuneBreakBoost = getAttr('tuneBreakBoost', toMergedObj(buildMap, buffMap));

        buffMap['vuln%'] = (buffMap['vuln%'] ?? 0) + tuneStrainStacks * tuneBreakBoost * 0.0012;
      }

      if (memberId) {
        const unisonBoonStacks = Object.keys(ctx.states.unison[memberId].boon).length;
        if (unisonBoonStacks) {
          buffMap['vuln%'] = (buffMap['vuln%'] ?? 0) + unisonBoonStacks * 0.03;
        }
      }
    }
  }

  return { buffMap, buffSpecs };
};
