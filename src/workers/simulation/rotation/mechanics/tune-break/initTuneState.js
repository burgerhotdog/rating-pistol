const MISTUNE_LIMIT = 36;

export function initTuneState() {
  const tuneState = {
    offTune: 0,
    offTuneCooldown: 0,

    isMistune() {
      return this.offTune === MISTUNE_LIMIT;
    },

    shifting: null,
    shiftingTimeLeft: 0,

    interfered: null,
    interferedTimeLeft: 0,
    interferedStacks: 0,
    interferedCooldown: 0,

    ruleStacks: 0,

    resetShifting() {
      this.shifting = null;
      this.shiftingTimeLeft = 0;
    },

    resetInterfered() {
      this.interfered = null;
      this.interferedTimeLeft = 0;
      this.interferedStacks = 0;
      this.interferedCooldown = 0;
    },

    inflictShifting(type) {
      this.shifting = type;
      this.shiftingTimeLeft = 25000;
    },
  };

  return tuneState;
}
