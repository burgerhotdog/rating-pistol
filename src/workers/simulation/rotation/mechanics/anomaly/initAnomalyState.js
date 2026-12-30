import { ELEMENT, ZZZ } from '@/data';

const LIMIT = 3000;

function initBuildupStore() {
  const buildupStore = {};

  for (const element in ELEMENT[ZZZ]) {
    buildupStore[element] = { total: 0, member: {} };
  }

  return buildupStore;
}

export function initAnomalyState() {
  const anomalyState = {
    buildup: initBuildupStore(),

    isBuildupFull(element) {
      return this.buildup[element].total === LIMIT;
    },

    applyBuildup(element, memberId, value) {
      const buildupState = this.buildup[element];
      const unitsAvailable = LIMIT - buildupState.total;
      const unitsApplied = Math.min(unitsAvailable, value);
      buildupState.total += unitsApplied;
      buildupState.member[memberId] = (buildupState.member[memberId] ?? 0) + unitsApplied;
    },

    resetBuildup(element) {
      const buildupState = this.buildup[element];
      buildupState.total = 0;
      buildupState.member = {};
    },

    current: null,
    element: null,
    timeLeft: 0,
    usesLeft: 0,
    cooldown: 0,
    shatterTimer: null,
    ratio: null,
    snapshot: null,

    reset() {
      this.current = null;
      this.element = null;
      this.timeLeft = 0;
      this.usesLeft = 0;
      this.cooldown = 0;
      this.shatterTimer = null;
      this.ratio = null;
      this.snapshot = null;
    },

    setRatio(element) {
      const memberBuildupStore = this.buildup[element].member;
      const ratio = {};

      for (const memberKey in memberBuildupStore) {
        ratio[memberKey] = memberBuildupStore[memberKey] / LIMIT;
      }

      this.ratio = ratio;
    },
  };

  return anomalyState;
}
