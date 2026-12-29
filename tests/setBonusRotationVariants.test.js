import { expect, it, vi } from 'vitest';
import { GI, WW } from '@/data';
import { initMember } from '@/utils';
import { buildCache } from '@/workers/simulation/cache';
import { runSetBonusTests } from '@/workers/simulation/lab-tests/runSetBonusTests';
import { runVariantDps } from '@/workers/simulation/lab-tests/variantDps';

vi.mock('@/workers/simulation/lab-tests/variantDps', () => ({
  runVariantDps: vi.fn(() => 100),
}));

it('replaces echo actions only in the main rotation during set tests', () => {
  const member = initMember(WW, 1311);
  member.rotationInit = [...member.rotationUnison];
  const cache = buildCache({ gameId: WW, charId: member.id, team: [member] });
  const original = structuredClone(cache);

  const results = runSetBonusTests(cache, { [member.id]: {} }, member.id, [{ 36: 5 }]);

  const overrides = vi.mocked(runVariantDps).mock.calls.map((call) => call[3]);
  expect(results).toHaveLength(1);
  expect(results[0].comboKey).toMatch(/^36_5(\|\d+)?$/);
  expect(overrides.some(({ rotation }) => rotation.some((action) => action.type === 'echoSkill'))).toBe(true);

  for (const override of overrides) {
    const variant = { ...cache.member[member.id], ...override };
    expect(variant.rotation.filter((action) => action.type === 'echoSkill').length).toBeLessThanOrEqual(1);
    expect(variant.rotationUnison.some((action) => action.type === 'echoSkill')).toBe(false);
    expect(variant.rotationInit.some((action) => action.type === 'echoSkill')).toBe(false);
  }
  expect(cache).toEqual(original);
});

it('does not simulate unselected set configurations', () => {
  vi.mocked(runVariantDps).mockClear();
  const member = initMember(WW, 1311);
  const cache = buildCache({ gameId: WW, charId: member.id, team: [member] });

  expect(runSetBonusTests(cache, { [member.id]: {} }, member.id, [])).toEqual([]);
  expect(runVariantDps).not.toHaveBeenCalled();
});

it('tests exactly the selected set and piece-count configurations', () => {
  vi.mocked(runVariantDps).mockClear();
  const member = initMember(GI, 10000002);
  const cache = buildCache({ gameId: GI, charId: member.id, team: [member] });
  const configurations = [{ 14001: 4 }, { 14002: 2, 14003: 2 }];

  const results = runSetBonusTests(cache, { [member.id]: {} }, member.id, configurations);

  expect(results.map(({ comboKey }) => comboKey)).toEqual(['14001_4', '14002_2+14003_2']);
  expect(runVariantDps).toHaveBeenCalledTimes(2);
});
