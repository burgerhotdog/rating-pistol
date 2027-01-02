import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ZZZ } from '@/data';
import { createRunEquipMap } from '@/workers/simulation/calibrate/runEquipMap';
import { createGetPenaltyMult } from '@/workers/simulation/penalty';
import { runRotation } from '@/workers/simulation/rotation';

vi.mock('@/workers/simulation/rotation', () => ({
  runRotation: vi.fn(),
}));

vi.mock('@/workers/simulation/penalty', () => ({
  createGetPenaltyMult: vi.fn(),
}));

const rotation = (damage, durationSeconds) => ({
  snapshots: () => [{ damage, healing: 0, shield: 0 }],
  durationSeconds,
  energyRecord: { 1: [] },
});

describe('ZZZ equipment evaluation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('removes slot 6 using normalized values and rates by the selected duration', () => {
    const equipList = [
      { mainstatId: 'hp', mainstatValue: 550 },
      { mainstatId: 'atk', mainstatValue: 316 },
      { mainstatId: 'def', mainstatValue: 184 },
      { mainstatId: 'critRate%', mainstatValue: 2400 },
      { mainstatId: 'electricDmgBonus%', mainstatValue: 3000 },
      { mainstatId: 'impact%', mainstatValue: 1800 },
    ];
    const cache = {
      gameId: ZZZ,
      memberIds: [1],
      teamResonance: { stats: {} },
      member: {
        1: {
          baseMap: {},
          staticMap: {},
          equipList,
        },
      },
    };
    const savedEquipMap = {
      hp: 550,
      atk: 316,
      def: 184,
      'critRate%': 0.24,
      'electricDmgBonus%': 0.3,
      'impact%': 0.18,
    };

    vi.mocked(runRotation)
      .mockReturnValueOnce(rotation(100, 10))
      .mockReturnValueOnce(rotation(100, 5))
      .mockReturnValueOnce(rotation(300, 15));

    const evaluate = createRunEquipMap(
      cache,
      { 1: savedEquipMap },
      1,
      { 1: 0 },
      { damage: 1 },
    );

    expect(runRotation.mock.calls[0][1][1]).not.toHaveProperty('impact%');
    expect(runRotation.mock.calls[1][1][1]['impact%']).toBeCloseTo(0.18);
    expect(runRotation.mock.calls[2][1][1]['anomalyMastery%']).toBeCloseTo(0.3);
    expect(evaluate({ 'impact%': 0.18 }).rates.damage).toBe(20);
    expect(evaluate({ 'anomalyMastery%': 0.3 }).rates.damage).toBe(20);
    expect(createGetPenaltyMult).not.toHaveBeenCalled();
  });
});
