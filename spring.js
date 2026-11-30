// Advance one critically damped coordinate by the elapsed seconds. Keeping
// both values on the caller's state preserves velocity when the target changes.
function stepCriticalSpring(state, target, rate, dt) {
  const offset = state.position - target;
  const slope = state.velocity + rate * offset;
  const decay = Math.exp(-rate * dt);
  state.position = target + (offset + slope * dt) * decay;
  state.velocity = (state.velocity - rate * slope * dt) * decay;
  if (Math.abs(state.position - target) >= .0008 || Math.abs(state.velocity) >= .012) return true;
  state.position = target;
  state.velocity = 0;
  return false;
}
