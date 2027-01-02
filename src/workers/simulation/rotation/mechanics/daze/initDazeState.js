const MAX_DAZE = 6000;
const STUN_DURATION = 12000;

export function initDazeState() {
  const dazeState = {
    gauge: 0,
    stunned: false,
    stunnedTimeLeft: null,

    isGaugeFull() {
      return this.gauge === MAX_DAZE;
    },

    inflictDaze(gauge) {
      this.gauge = Math.min(MAX_DAZE, this.gauge + gauge);
    },

    setStunned() {
      this.stunned = true;
      this.stunnedTimeLeft = STUN_DURATION;
    },

    reset() {
      this.gauge = 0;
      this.stunned = false;
      this.stunnedTimeLeft = null;
    },
  };

  return dazeState;
}
