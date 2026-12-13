import lanterns from './out-there-lanterns.json' with { type: 'json' };
import { outThereCamp } from './out-there-site.mjs';

// Region metres, shared with the exported bronze housings and timber brackets.
// Keep the camp plus five lanterns inside the permanent six-point-light pool.
export const outThereLanterns = lanterns.fixtures;
export const outTherePracticals = [
  ...outThereLanterns.map(({bulb,power,reach}) =>
    [bulb, '#ffd19a', power, reach, 'exterior', 'trail']),
  [[outThereCamp.x,outThereCamp.y+.7,outThereCamp.z], '#ffa04a', 5, 9, 'fire', 'trail'],
];
