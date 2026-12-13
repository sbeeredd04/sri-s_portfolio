// The visible sea currently perturbs normals without displacing its surface.
// Foam must stay just above that mean plane, including at physical troughs.
export const wakeSurfaceHeight = .035;

const clampUnit = (value, fallback) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;

function conditions(weather = {}, daylight = 1) {
  return {
    wind: clampUnit((weather?.wind ?? 4) / 15, 4 / 15),
    cloud: clampUnit(weather?.cloud, .45),
    daylight: clampUnit(daylight, 1),
  };
}

// Own this once above the surface and asynchronously loaded vessels. Uniform
// objects retain their identity so a late subscriber sees the current phase.
export function createBayWaterState(weather = {}, daylight = 1) {
  const initial = conditions(weather, daylight);
  return {
    time: { value: 0 },
    wind: { value: initial.wind },
    cloud: { value: initial.cloud },
    daylight: { value: initial.daylight },
  };
}

export function advanceBayWaterState(state, dt, animate, weather, daylight) {
  const step = Number.isFinite(dt) ? Math.max(0, Math.min(.05, dt)) : 0;
  if (animate) state.time.value += step;
  const target = conditions(weather, daylight);
  // A paused scene may render only on input; selected lighting must still apply.
  const blend = animate ? 1 - Math.exp(-1.8 * step) : 1;
  for (const key of ["wind", "cloud", "daylight"])
    state[key].value += (target[key] - state[key].value) * blend;
  return state;
}
