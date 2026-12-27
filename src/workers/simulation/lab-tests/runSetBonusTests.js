import { SET, ECHO, WW } from '@/data';
import {
  isEnabled,
  normalizeAction,
  normalizeEffect,
  resolveEffectTokens,
  resolveModifyEffects,
  toMergedObj,
} from '@/utils';
import { runVariantDps } from './variantDps';

function getNormalizedSetEffects(effectSources, gameId, ownerId, memberIds, counts) {
  const normalized = {};

  for (const { rawEffects, pieces, sourceId } of effectSources) {
    const sharedNormCtx = { gameId, ownerId, sourceId, sourceType: 'set', memberIds, counts };

    for (const [index, rawEffect] of rawEffects.entries()) {
      if (
        rawEffect.bonus > pieces ||
        !isEnabled(gameId, rawEffect, ownerId, counts, memberIds)
      ) continue;

      const normCtx = { ...sharedNormCtx, index };
      const effect = normalizeEffect(gameId, rawEffect, normCtx);
      normalized[effect.key] = effect;
    }
  }

  const tokenResolved = resolveEffectTokens(normalized);
  return resolveModifyEffects(tokenResolved);
}

function getNormalizedEchoEffects(gameId, ownerId, echoId, memberIds, weaponRank, counts) {
  const rawEffects = ECHO[echoId]?.effects ?? [];
  const sharedNormCtx = { gameId, ownerId, sourceId: echoId, sourceType: 'echo', memberIds, weaponRank, counts };

  const normalized = {};
  for (const [index, rawEffect] of rawEffects.entries()) {
    if (!isEnabled(gameId, rawEffect, ownerId, counts, memberIds)) continue;

    const normCtx = { ...sharedNormCtx, index };
    const effect = normalizeEffect(gameId, rawEffect, normCtx);
    normalized[effect.key] = effect;
  }

  const tokenResolved = resolveEffectTokens(normalized);
  return resolveModifyEffects(tokenResolved);
}

function buildEchoAction(gameId, echoId, ownerId, memberIds) {
  const rawAction = ECHO[echoId]?.action;

  if (!rawAction) {
    return undefined;
  }

  return normalizeAction(gameId, rawAction, { ownerId, category: 'echoSkill', index: 0, memberIds });
}

// Mirrors the main echo insertion timing in compileCache's getConvertedRotation
function withEchoAction(rotation, echoAction, timing) {
  if (!echoAction) return rotation;

  const result = [...rotation];
  let insertAtIndex = result.length;
  if (timing === 'start') {
    insertAtIndex = result[0]?.type === 'introSkill' ? 1 : 0;
  } else if (result.at(-1)?.type === 'outroSkill') {
    insertAtIndex = -1;
  }
  result.splice(insertAtIndex, 0, echoAction);
  return result;
}

// Candidate main echoes must belong to one of the sets under test in this pass, and have a usable skill
function getEchoCandidates(gameId, testSetIds) {
  if (gameId !== WW || !testSetIds.length) return [];
  const includesSet32 = testSetIds.includes(32);
  return Object.values(ECHO).filter((echoData) => {
    if (echoData.disabled) return false;
    if (!echoData.action && !echoData.effects?.length) return false;
    if (!echoData.sets.some((setId) => testSetIds.includes(setId))) return false;

    // Exception: when set 32 is part of this test, disallow 4-cost echoes
    // that come from any of the *other* sets being tested (i.e. not set 32 itself)
    if (includesSet32 && echoData.cost === 4 && !echoData.sets.includes(32)) {
      return false;
    }

    return true;
  });
}

export function runSetBonusTests(cache, equipMaps, charId, configurations) {
  const gameId = cache.gameId;
  const mCache = cache.member[charId];

  const nonSetEffects = Object.fromEntries(
    Object.entries(mCache.effects)
      .filter(([, effect]) => !(
        mCache.setCounts[effect.sourceId] ||
        effect.sourceId === mCache.mainEcho
      ))
  );

  const oldStaticMapPart = Object.values(mCache.staticEffects)
    .filter((effect) => !(
      mCache.setCounts[effect.sourceId] ||
      effect.sourceId === mCache.mainEcho
    ))
    .reduce((acc, effect) => toMergedObj(acc, ...effect.buff.map(({ stats }) => stats)), {});

  const nonEchoRotation = mCache.rotation.filter((action) =>
    action.type !== 'echoSkill' || action.ownerId !== charId
  );

  const runTest = (effectSources) => {
    const setEffects = getNormalizedSetEffects(effectSources, gameId, charId, cache.memberIds, cache.counts);
    const testSetIds = effectSources.map(({ sourceId }) => sourceId);
    const echoCandidates = getEchoCandidates(gameId, testSetIds);

    const runWithEcho = (echoId) => {
      const echoEffects = echoId != null
        ? getNormalizedEchoEffects(gameId, charId, echoId, cache.memberIds, mCache.weaponRank, cache.counts)
        : {};

      const effects = {
        ...nonSetEffects,
        ...setEffects,
        ...echoEffects,
      };

      const newStaticMap = Object.values({ ...setEffects, ...echoEffects })
        .filter((effect) => effect.static)
        .reduce((acc, effect) => toMergedObj(acc, ...effect.buff.map(({ stats }) => stats)), {});

      const echoAction = echoId != null ? buildEchoAction(gameId, echoId, charId, cache.memberIds) : undefined;
      const rotation = withEchoAction(nonEchoRotation, echoAction, ECHO[echoId]?.timing);

      return runVariantDps(cache, equipMaps, charId, {
        staticMap: toMergedObj(newStaticMap, oldStaticMapPart),
        effects,
        rotation,
      });
    };

    if (!echoCandidates.length) {
      return { dps: runWithEcho(null), echoId: null };
    }

    let best = { dps: -Infinity, echoId: null };

    for (const echo of echoCandidates) {
      const dps = runWithEcho(echo.id);
      if (dps > best.dps) {
        best = { dps, echoId: echo.id };
      }
    }

    return best;
  };

  return configurations.map((setCounts) => {
    const effectSources = Object.entries(setCounts).map(([setId, pieces]) => ({
      rawEffects: SET[gameId][setId].effects,
      pieces,
      sourceId: Number(setId),
    }));
    const { dps, echoId } = runTest(effectSources);
    const key = Object.entries(setCounts).map(([setId, size]) => `${setId}_${size}`).join('+') || 'none';
    return { comboKey: echoId != null ? `${key}|${echoId}` : key, dps };
  });
}
