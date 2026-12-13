import test from "node:test";
import assert from "node:assert/strict";
import { streetRoutes } from "../app/lib/street-view.mjs";
import { navigationStop } from "../app/lib/mobile-navigation.mjs";

test("phone navigation preserves playable walking and redirects unsupported street cameras", () => {
  assert.equal(navigationStop("studio", "roam:roof", true), "roam:roof");
  assert.equal(navigationStop("future", "roam:writing", true), "roam:writing");
  assert.equal(navigationStop("trail", "roam:overlook", true), "roam:overlook");
  assert.equal(navigationStop("studio", "street:4", true), "arrival");
  assert.equal(navigationStop("court", "roam", true), "roam");
});

test("authored closeups, cinematic views and desktop walking remain available", () => {
  for (const stop of ["arrival", "desk", "bookshelf", "walk"])
    assert.equal(navigationStop("studio", stop, true), stop);
  for (const stop of ["roam", "roam:roof", "street:4"])
    assert.equal(navigationStop("studio", stop, false), stop);
});

test("phone navigation keeps all guided harbor bridge steps", () => {
  const stops = streetRoutes.studio.flatMap((node, index) =>
    node.group === "viaduct" ? [`street:${index}`] : []);
  assert.equal(stops.length, 5);
  for (const stop of stops) assert.equal(navigationStop("studio", stop, true), stop);
});

test("phone navigation keeps all five Red Span steps", () => {
  const stops = streetRoutes.projects.flatMap((node, index) =>
    node.group === "bay" ? [`street:${index}`] : []);
  assert.equal(stops.length, 5);
  for (const stop of stops) assert.equal(navigationStop("projects", stop, true), stop);
});

test("resizing preserves every stop along the Home workshop walk", () => {
  const walk = streetRoutes.studio.flatMap((node, i) =>
    node.group === "workshop" ? [`street:${i}`] : []);
  assert.equal(walk.length, 4);
  for (const stop of walk) assert.equal(navigationStop("studio", stop, true), stop);
});

test("both bridges continue at standing height along the shared After Hours apron on phone and desktop", async () => {
  const { streetRange, streetStop, westLandingStop } = await import("../app/lib/street-view.mjs");
  const { afterHoursLandingWalk } = await import("../app/lib/afterhours-landing-walk.mjs");
  const { worldPoint } = await import("../app/lib/world-layout.mjs");
  const { connections } = await import("../app/lib/world-paths.mjs");
  const points=afterHoursLandingWalk.points;
  const range=streetRange("court",westLandingStop);
  for(const origin of ["studio","projects"]) {
    const route=connections.find(([from,to])=>from===origin && to==="court");
    assert.ok(worldPoint("court",route[3]).distanceTo(worldPoint("court",points[0]))<.01);
  }
  for (const [i,point] of [points[0],points[31],points.at(-1)].entries()){
    const id=`street:${range.start+i}`;
    for(const phone of [false,true]) assert.equal(navigationStop("court",id,phone),id);
    assert.deepEqual(streetStop("court",id).worldPosition,worldPoint("court",point).toArray());
  }
});
