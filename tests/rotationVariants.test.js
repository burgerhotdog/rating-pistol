import { describe, expect, it } from 'vitest';
import { WW } from '@/data';
import { initMember } from '@/utils';
import { buildCache } from '@/workers/simulation/cache';
import { runRotation } from '@/workers/simulation/rotation';

describe('rotation variants', () => {
  it('inserts the main echo only in the main rotation', () => {
    const member = initMember(WW, 1311);
    member.rotationInit = [...member.rotationUnison];
    const cache = buildCache({ gameId: WW, charId: member.id, team: [member] });
    const cachedMember = cache.member[member.id];

    expect(cachedMember.rotation.some((action) => action.type === 'echoSkill')).toBe(true);
    for (const rotation of [cachedMember.rotationUnison, cachedMember.rotationInit]) {
      expect(rotation.some((action) => action.type === 'echoSkill')).toBe(false);
    }
  });

  it('records main and alternate rotation durations in a repeated-member order', () => {
    const [a, b, c] = [1311, 1312, 1512];
    const memberIds = [a, b, c];
    const cache = {
      gameId: WW,
      charId: a,
      memberIds,
      rotationOrder: [c, b, a, b, a],
      member: Object.fromEntries(memberIds.map((id) => [id, {
        id, effects: {}, staticMap: {}, baseMap: {},
      }])),
    };

    for (const [id, main, alternate] of [[a, 10, 15], [b, 20, 25], [c, 30, 70]]) {
      const member = cache.member[id];
      const action = { ownerId: id, type: 'basicAttack', hitOffsets: [0] };
      member.rotation = [{ ...action, duration: main * 1000 }];
      member.rotationUnison = [{ ...action, duration: alternate * 1000 }];
    }
    const equipMaps = Object.fromEntries(memberIds.map((id) => [id, {}]));

    expect(runRotation(cache, equipMaps).durationSeconds).toBe(140);
    delete cache.member[a].rotationUnison;
    expect(runRotation(cache, equipMaps).durationSeconds).toBe(135);
  });
});
