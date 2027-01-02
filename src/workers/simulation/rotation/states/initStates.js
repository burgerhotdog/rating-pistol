import { CHARACTER, GI, WW, ZZZ } from '@/data';
import { initAnomalyState } from '../mechanics/anomaly';
import { initTuneState } from '../mechanics/tune-break';
import { initDazeState } from '../mechanics/daze';

function initEnergyStates(gameId, memberIds) {
  const energyStates = {};

  for (const memberId of memberIds) {
    const { energy } = CHARACTER[gameId][memberId];
    if (!energy) continue;

    energyStates[memberId] = energy;
  }

  return energyStates;
}

export const initStates = (gameId, memberIds) => {
  const initPerMember = (init = () => ({})) =>
    Object.fromEntries(memberIds.map((id) => [id, init()]));

  return {
    runtime: 0,
    onFieldId: null,
    shielded: 0,
    rules: {},
    globalCooldowns: {},
    applyCooldowns: {},
    globalEffects: {},
    memberEffects: initPerMember(),
    memberHealth: initPerMember(() => 1),
    energy: initEnergyStates(gameId, memberIds),
    ...(gameId === GI && {
      particles: [],
      aura: {},
      icd: initPerMember(),
      sourcewaterDroplets: { count: 0, timers: [] },
      bondOfLife: initPerMember(() => 0),
      nightsoul: initPerMember(() => ({
        blessing: false,
        points: 0,
      })),
    }),
    ...(gameId === WW && {
      concerto: initPerMember(() => 0),
      negativeStatuses: {},
      tune: initTuneState(),
      unison: initPerMember(() => ({
        timeLeft: 0,
        boon: {},
      })),
    }),
    ...(gameId === ZZZ && {
      daze: initDazeState(),
      anomaly: initAnomalyState(),
    }),
  };
};
