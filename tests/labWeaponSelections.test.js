import { beforeEach, expect, it, vi } from 'vitest';
import { WW } from '@/data';
import { initMember } from '@/utils';
import { buildCache } from '@/workers/simulation/cache';
import { runLabTests } from '@/workers/simulation/lab-tests/runLabTests';
import { runBestVariantDps } from '@/workers/simulation/lab-tests/variantDps';

vi.mock('@/workers/simulation/lab-tests/variantDps', () => ({
  runBestVariantDps: vi.fn(() => 100),
  runVariantDps: vi.fn(() => 100),
}));
vi.mock('@/workers/simulation/lab-tests/weapon/testNormStats', () => ({
  createTestNormStats: () => () => null,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

it('runs only the selected compatible weapons', () => {
  const member = initMember(WW, 1311);
  member.build = { equipList: [] };
  const cache = buildCache({ gameId: WW, charId: member.id, team: [member] });
  const selected = [21050011, 21050012];

  const results = runLabTests(cache, { [member.id]: {} }, 'weapons', selected);

  expect(results.map(({ weaponId }) => weaponId)).toEqual(selected);
  expect(runBestVariantDps).toHaveBeenCalledTimes(selected.length);
});

it('does not simulate weapons when none are selected and rejects invalid choices', () => {
  const member = initMember(WW, 1311);
  member.build = { equipList: [] };
  const cache = buildCache({ gameId: WW, charId: member.id, team: [member] });
  const equipMaps = { [member.id]: {} };

  expect(runLabTests(cache, equipMaps, 'weapons', [])).toEqual([]);
  expect(runBestVariantDps).not.toHaveBeenCalled();
  expect(() => runLabTests(cache, equipMaps, 'weapons', [-1])).toThrow('Invalid weapon for comparison');
  expect(() => runLabTests(cache, equipMaps, 'other', [])).toThrow('Unknown lab comparison type');
});
