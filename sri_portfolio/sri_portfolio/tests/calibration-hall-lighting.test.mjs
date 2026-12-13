import test from "node:test";
import assert from "node:assert/strict";
import {DoubleSide, Raycaster, ShaderLib, Vector3} from "three";
import {hallSource} from "../app/lib/calibration-hall-source.mjs";
import {gaugeDial, hallCenter, hallIndex} from "../app/lib/calibration-hall.mjs";
import {calibrationHallLighting, finishCollimatorGlass} from "../app/lib/calibration-hall-lighting.mjs";
import {pierBollardPractical} from "../app/lib/made-lighting.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const {scene} = await shippedModel(hallSource.split("?")[0], {geometryOnly:true});
scene.position.set(...hallCenter);
scene.updateMatrixWorld(true);
scene.traverse(node => {if(node.isMesh) node.material.side = DoubleSide;});
const directionUp = new Vector3(0,1,0);
const hallPoint = local => new Vector3(...hallCenter).add(new Vector3(...local));

function ceilingDiffuser(position) {
  const hit = new Raycaster(new Vector3(...position),directionUp,0,.05)
    .intersectObject(scene,true)[0];
  assert.equal(hit?.object.material.name,"Warm opal");
}

test("only the front objective transmits the recessed optical train in the close model",()=>{
  const materials = new Map();
  scene.traverse(node => {if (node.isMesh) materials.set(node.material.name,node.material);});
  const front = materials.get("Optical glass").clone();
  const rear = materials.get("Coated objective doublet");
  finishCollimatorGlass(front,true);
  assert.equal(front.transparent,true);
  assert.equal(front.depthWrite,false);
  assert(front.metalness === 0 && front.opacity <= .10);
  assert.equal(rear.transparent,false);
  const shader = {fragmentShader:ShaderLib.standard.fragmentShader};
  front.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/getIBLRadiance\(sight, normal, roughnessFactor\)/);
  assert.match(shader.fragmentShader,/diffuseColor\.a = mix\(opacity, .94, grazing\)/);
  const distant = materials.get("Optical glass").clone();
  finishCollimatorGlass(distant,false);
  assert.equal(distant.transparent,false);
  front.dispose();
  distant.dispose();
});

test("an actual opal under the loading canopy grazes the visitor-facing optic and leaves the back bench lit",()=>{
  const setup = calibrationHallLighting("projects","calibration-bench");
  const approach=calibrationHallLighting("projects","calibration-hall");
  assert.deepEqual(approach.lights.slice(0,5),setup.lights.slice(0,5));
  assert.equal(approach.lights.length,6);
  assert.equal(approach.lights[5],pierBollardPractical);
  assert.equal(approach,calibrationHallLighting("projects","roam:calibration-hall"));
  assert.equal(setup.lights.length,6);
  setup.lights.slice(0,4).forEach(([p])=>ceilingDiffuser(p));
  const [source,,power,reach]=setup.lights[0];
  const eye = new Vector3(...source);
  const axis = new Vector3(...setup.target).sub(eye).normalize();
  for (const [dy,dz] of [[0,0],[.43,0],[-.43,0],[0,.43],[0,-.43]]) {
    const ray = hallPoint(hallIndex).add(new Vector3(0,dy,dz)).sub(eye);
    const distance = ray.length();
    ray.normalize();
    assert(ray.angleTo(axis) < setup.angle);
    const incidence = ray.x; // glazing normal points out of the portal toward -X
    assert(incidence > .72 && power * incidence / distance**2 > .9);
    assert(distance < reach);
    assert.equal(new Raycaster(eye,ray,0,distance-.10).intersectObject(scene,true).length,0);
  }
});

test("the comparator receives its own lower-level light without an upstairs source bleeding through the slab",()=>{
  const setup = calibrationHallLighting("projects","gauge-room");
  assert.equal(setup.lights.length,2);
  assert.deepEqual(setup.target,gaugeDial);
  for (const [p] of setup.lights) {
    ceilingDiffuser(p);
    assert(p[1] < hallCenter[1]+2.36);
  }
  const [source,,power,reach] = setup.lights[0];
  const eye = new Vector3(...source);
  const direction = new Vector3(...gaugeDial).sub(eye);
  const distance = direction.length();
  direction.normalize();
  const incident = -direction.z * power / distance**2;
  assert(incident > 1.0 && incident < 2.0 && distance < reach);
  // The moving needle and its central spindle correctly shade a narrow line.
  // Both shoulders of the engraved scale must actually receive this strip.
  for (const x of [-.045,.045]) for (const y of [-.045,0,.045]) {
    const delta = new Vector3(...gaugeDial).add(new Vector3(x,y,0)).sub(eye);
    const hits = new Raycaster(eye,delta.clone().normalize(),0,delta.length()).intersectObject(scene,true);
    assert.equal(hits[0]?.object.material.name, "Satin silver dial");
  }
  assert.equal(calibrationHallLighting("court","gauge-room"),null);
  assert.equal(calibrationHallLighting("projects","arrival"),null);
});
