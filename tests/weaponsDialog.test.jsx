import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { BarChart } from 'recharts';
import WeaponsDialog from '@/components/simulation-results/3-lab/WeaponsDialog';

vi.mock('@mui/material', () => ({ Paper: 'div', Stack: 'div', Typography: 'span' }));
vi.mock('@mui/material/styles', () => ({
  alpha: vi.fn(),
  useTheme: () => ({ palette: { text: { primary: '#000' } }, qualityColors: {} }),
}));
vi.mock('recharts', () => ({
  Bar: 'div',
  BarChart: vi.fn(() => null),
  LabelList: 'div',
  Tooltip: 'div',
  XAxis: 'div',
  YAxis: 'div',
  matchByDataKey: vi.fn(),
}));
vi.mock('@/hooks', () => ({
  usePageParams: () => ({ gameId: 'wuthering-waves' }),
  useData: () => ({
    1: { name: 'Current', quality: 5 },
    2: { name: 'Alternative', quality: 5 },
  }),
}));
vi.mock('@/utils', () => ({
  formatDmg: vi.fn(),
  formatNum: vi.fn(),
  getIdIcon: vi.fn(() => 'icon'),
}));

it('keeps the actual current DPS while optionally normalizing selected weapons', () => {
  const props = {
    userMember: { weaponId: 1, weaponRank: 1 },
    userDps: 100,
    weaponResults: [{ weaponId: 2, weaponRank: 1, dps: 90, normalized: 110 }],
  };
  renderToStaticMarkup(createElement(WeaponsDialog, { ...props, normalize: true }));
  const normalized = vi.mocked(BarChart).mock.lastCall[0].data;
  expect(normalized).toEqual([
    expect.objectContaining({ weaponId: 2, dps: 110, isUser: false }),
    expect.objectContaining({ weaponId: 1, dps: 100, isUser: true }),
  ]);

  renderToStaticMarkup(createElement(WeaponsDialog, { ...props, normalize: false }));
  const original = vi.mocked(BarChart).mock.lastCall[0].data;
  expect(original.find(({ weaponId }) => weaponId === 2).dps).toBe(90);
});
