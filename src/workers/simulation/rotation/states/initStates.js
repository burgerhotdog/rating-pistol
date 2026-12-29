import { CHARACTER, GI, WW, ZZZ } from '@/data';
import { resetInterfered } from '../mechanics/tune-break';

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
      tune: {
        offTune: 0,
        offTuneCooldown: 0,
        shifting: null,
        shiftingTimeLeft: 0,
        interfered: null,
        interferedTimeLeft: 0,
        interferedStacks: 0,
        interferedCooldown: 0,
        ruleStacks: 0,
        resetInterfered() {
          return resetInterfered(this);
        },
      },
      unison: initPerMember(() => ({
        timeLeft: 0,
        boon: {},
      })),
    }),
    ...(gameId === ZZZ && {
      daze: {
        stunned: false,
        gauge: 0,
      },
      anomaly: {
        buildup: {},
        current: null,
        timeLeft: 0,
        usesLeft: 0,
        cooldown: 0,
        ratio: null,
        snapshot: null,
        frostbite: 0,
      },
    }),
  };
};
