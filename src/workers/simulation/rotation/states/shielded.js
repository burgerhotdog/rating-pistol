export function advanceShielded(ctx, elapsed) {
  const { states } = ctx;
  if (!states.shielded) return;

  const prev = states.shielded;
  states.shielded = Math.max(0, prev - elapsed);
}

export function updateShielded(ctx, duration) {
  const { states } = ctx;

  const prev = states.shielded;
  states.shielded = Math.max(duration, prev);
}
