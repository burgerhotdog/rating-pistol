import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WW } from '@/data';
import { initMember } from '@/utils';
import { buildCache } from '@/workers/simulation/cache';
import { runRotation } from '@/workers/simulation/rotation';
import { benchmarkSkillLevels } from '@/workers/simulation/skill-level-tests';

vi.mock('@/workers/simulation/rotation', () => ({
  runRotation: vi.fn((cache) => ({
    snapshots: () => [{ damage: 100 }],
    energyRecord: Object.fromEntries(cache.memberIds.map((id) => [id, []])),
    durationSeconds: 20,
  })),
}));

function makeMember(gameId, id, skillId, actionRef) {
  const member = initMember(gameId, id);
  member.rank = 0;
  member.skillLevels[skillId] = 1;
  member.rotation = [actionRef];
  member.rotationUnison = [actionRef];
  member.rotationInit = [actionRef];
  return member;
}

function buildMemberCache(gameId, member) {
  return buildCache({ gameId, charId: member.id, team: [member] });
}

function expectUpdatedRotations(actual, original, expected, actionRef) {
  for (const key of ['rotation', 'rotationUnison', 'rotationInit']) {
    const compressed = (member) => member[key].find((action) => action.ref === actionRef).damage.compressed;
    expect(compressed(actual)).toEqual(compressed(expected));
    expect(compressed(actual)).not.toEqual(compressed(original));
  }
}

describe('skill-level updates across rotation variants', () => {
  beforeEach(() => {
    vi.mocked(runRotation).mockClear();
  });

  it('updates all variants for a skill-level benchmark without changing the source cache', () => {
    const member = makeMember(WW, 1311, 'normalAttack', 'normalAttack.2');
    const cache = buildMemberCache(WW, member);
    const original = structuredClone(cache);
    const upgraded = structuredClone(member);
    upgraded.skillLevels.normalAttack = 2;
    const expected = buildMemberCache(WW, upgraded);

    benchmarkSkillLevels(cache, { [member.id]: {} }, member.id, 1);

    const tested = vi.mocked(runRotation).mock.calls[0][0];
    expectUpdatedRotations(tested.member[member.id], original.member[member.id], expected.member[member.id], 'normalAttack.2');
    expect(cache).toEqual(original);
  });
});
