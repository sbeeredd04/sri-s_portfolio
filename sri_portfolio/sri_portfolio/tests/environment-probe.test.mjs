import test from 'node:test';
import assert from 'node:assert/strict';
import { environmentProbeKey, environmentProbeState } from '../app/lib/environment-probe.mjs';
import { worldTime } from '../app/lib/world-time.mjs';
import { resolveWorldLight } from '../app/lib/world-lighting.mjs';

const clear={cloud:0,rain:0,fog:0};
const solar=resolveWorldLight('day',{},clear);
test('reflections respond to changed solar direction and warmth even at constant noon brightness',()=>{
  const base=environmentProbeKey('projects',solar);
  assert.notEqual(base,environmentProbeKey('projects',{...solar,direction:[.72,.56,.41]}));
  assert.notEqual(base,environmentProbeKey('projects',{...solar,warmth:1}));
  assert.notEqual(base,environmentProbeKey('projects',{...solar,weather:{...clear,cloud:1}}));
  assert.equal(base,environmentProbeKey('projects',{...solar,direction:solar.direction.map(x=>x+.000001)}));
});
test('2:30 AM San Francisco has a dark probe with no solar glow independently of any earlier day view',()=>{
  const live=resolveWorldLight('live',worldTime(new Date('2026-11-09T10:30:00Z')),clear);
  assert.equal(live.hour,2);assert.equal(live.daylight,0);
  const state=environmentProbeState('projects',live);
  assert.equal(state.glow.r+state.glow.g+state.glow.b,0);
  const day=environmentProbeState('projects',solar);
  assert.ok(state.horizon.getHSL({}).l < day.horizon.getHSL({}).l*.1);
  assert.deepEqual(state.up.toArray(),[0,1,0]);
});
test('probe uses the same occupied-world solar direction in overview and in a room',()=>{
  const world=environmentProbeState('planet',solar),room=environmentProbeState('projects',solar);
  assert.deepEqual(world.sun.toArray(),room.sun.toArray());
  assert.deepEqual(world.up.toArray(),room.up.toArray());
  assert.deepEqual(world.zenith.toArray(),room.zenith.toArray());
  assert.deepEqual(world.horizon.toArray(),room.horizon.toArray());
});

test('ground bounce follows each island surface and the current sky', () => {
  const quay = environmentProbeState('projects', solar);
  const deck = environmentProbeState('court', solar);
  const grove = environmentProbeState('trail', solar);
  const nightGrove = environmentProbeState('trail', resolveWorldLight('night', {}, clear));
  for (const probe of [quay, deck, grove]) {
    for (const channel of ['r', 'g', 'b']) {
      assert.ok(probe.groundLight[channel] > 0 && probe.groundLight[channel] < probe.horizon[channel] * .5);
    }
  }
  assert.ok(quay.groundLight.r / quay.horizon.r > deck.groundLight.r / deck.horizon.r);
  assert.ok(grove.groundLight.g / grove.horizon.g > grove.groundLight.b / grove.horizon.b);
  assert.ok(nightGrove.groundLight.g < grove.groundLight.g * .1);
  assert.equal(environmentProbeState('planet', solar).groundLight, null);
});
