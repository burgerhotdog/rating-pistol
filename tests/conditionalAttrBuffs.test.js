import { describe, expect, it } from 'vitest';
import { ZZZ } from '@/data';
import { evaluateFilter } from '@/utils';
import { getBuffMap } from '@/workers/simulation/rotation/core/getStatMap';
import { resolveSnapshot } from '@/workers/simulation/rotation/snapshot/resolveSnapshot';

const specId = 1;
const recipientId = 2;

function createCtx(buff) {
  const effect = {
    key: 'conditional-buff',
    ownerId: specId,
    buff: Array.isArray(buff) ? buff : [buff],
  };
  const state = {
    effect,
    stacks: 1,
    store: null,
  };
  const memberEffects = {
    [specId]: {},
    [recipientId]: { [effect.key]: state },
  };
  state.store = memberEffects[recipientId];

  const ctx = {
    cache: {
      gameId: ZZZ,
      member: {
        [specId]: {
          baseMap: { 'critRate%': 0.05 },
        },
      },
    },
    specId,
    buildMaps: {
      [specId]: { 'critRate%': 0.4 },
      [recipientId]: {},
    },
    attrMaps: {
      [specId]: { 'critRate%': 0.4 },
    },
    states: {
      globalEffects: {},
      memberEffects,
      onFieldId: recipientId,
      anomaly: { current: null },
    },
  };
  ctx.runFilter = (filter) =>
    evaluateFilter({ attrMap: ctx.attrMaps[specId] }, filter);

  return ctx;
}

function createSnapshot(ctx, collectedBuffs) {
  const snapshot = {
    unresolved: {
      memo: new Map(),
      part: 'damage',
      ownerId: recipientId,
      action: { ownerId: recipientId, damage: {} },
      buffMap: collectedBuffs.buffMap,
      buffSpecs: collectedBuffs.buffSpecs,
      conditionalBuffs: collectedBuffs.conditionalBuffs,
      specSourceBuffMap: {},
      formula: (stats) => stats['critDmg%'] ?? 0,
      usedAttrs: new Set(),
      splitScale: 1,
    },
  };

  resolveSnapshot(ctx, snapshot);
  return snapshot;
}

describe('conditional attribute buffs during equipment evaluation', () => {
  it('uses the tested equipment for an attr threshold on a team-stored buff', () => {
    const ctx = createCtx({
      filter: {
        attrMap: {
          'critRate%': { '>=': 0.5 },
        },
      },
      stats: { 'critDmg%': 0.15 },
    });
    const collectedBuffs = getBuffMap(ctx, { memberId: recipientId });

    expect(collectedBuffs.buffMap).not.toHaveProperty('critDmg%');
    expect(collectedBuffs.conditionalBuffs).toHaveLength(1);

    const snapshot = createSnapshot(ctx, collectedBuffs);
    expect(snapshot.damage({ 'critRate%': 0.05 })).toBe(0);
    expect(snapshot.damage({ 'critRate%': 0.275 })).toBeCloseTo(0.075);
    expect(snapshot.damage({ 'critRate%': 0.5 })).toBeCloseTo(0.15);
  });

  it('keeps the first passing candidate when tested stats change the threshold', () => {
    const ctx = createCtx([
      {
        filter: {
          attrMap: {
            'critRate%': { '>=': 0.5 },
          },
        },
        stats: { 'critDmg%': 0.15 },
      },
      {
        stats: { 'critDmg%': 0.05 },
      },
    ]);
    const collectedBuffs = getBuffMap(ctx, { memberId: recipientId });

    const snapshot = createSnapshot(ctx, collectedBuffs);
    expect(snapshot.damage({ 'critRate%': 0.05 })).toBeCloseTo(0.05);
    expect(snapshot.damage({ 'critRate%': 0.275 })).toBeCloseTo(0.1);
    expect(snapshot.damage({ 'critRate%': 0.5 })).toBeCloseTo(0.15);
  });
});
