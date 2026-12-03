import { GI, WW, ZZZ } from '@/data';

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
    ...(gameId === GI && {
      particles: [],
      aura: {},
      icd: initPerMember(),
      sourcewaterDroplets: {
        count: 0,
        timers: [],
      },
      bondOfLife: initPerMember(() => 0),
      nightsoul: initPerMember(() => ({
        blessing: false,
        points: 0,
      })),
    }),
    ...(gameId === WW && {
      negativeStatuses: {},
      tune: {
        offTune: 0,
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
    }),
  };
};
