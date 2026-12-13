import test from "node:test";
import assert from "node:assert/strict";
import { createStationPresence, validVisitorPose } from "../app/lib/station-presence.mjs";
import { advanceWalker, WALK_SPEED, RUN_SPEED } from "../app/lib/walk-network.mjs";
import { Vector3, Line3 } from "three";
import { guideAddress, guideVisitHref, islandVisits } from "../app/lib/island-art-guide.mjs";

const pose = {mode:"walk",position:[0,451,10],rotation:[0,0,0,1],speed:2.4};

test("two visitors can join, walk and board a shared ride without revealing each other's write token", () => {
  let time=100;
  const bay=createStationPresence(()=>time);
  const a=bay.update({pose}).body, b=bay.update({pose}).body;
  assert.deepEqual(b.peers.map(p=>p.id),[a.id]);
  assert.equal(b.peers[0].token,undefined);
  assert.equal(bay.update({token:b.token,pose}).status,429);
  time+=250;
  assert.equal(bay.update({token:a.token,pose:{...pose,mode:"ferry-deck"}}).status,200);
  assert.equal(bay.update({token:b.token,pose}).body.peers[0].mode,"ferry-deck");
  assert.equal(bay.update({token:a.id,pose}).status,410);
  bay.update({token:a.token,leave:true});
  assert.deepEqual(bay.peers().map(p=>p.id),[b.id]);
  time+=10001;assert.equal(bay.peers().length,0);
});

test("network snapshots enforce finite transforms, bounded speed, room capacity and valid rotations", () => {
  assert.ok(!validVisitorPose({...pose,speed:Infinity}));
  assert.ok(!validVisitorPose({...pose,rotation:[0,0,0,0]}));
  assert.ok(!validVisitorPose({...pose,position:[0,0,1e5]}));
  const bay=createStationPresence(()=>100);
  for (let n=0;n<48;n++) assert.equal(bay.update({pose}).status,200);
  assert.equal(bay.update({pose}).status,429);
});

test("a diagonal run uses the same swept path boundaries and speed as a straight run", () => {
  const a=new Vector3(-20,0,0),b=new Vector3(20,0,0),up=new Vector3(0,1,0);
  const network=[{a,b,up,half:4,world:"projects",line:new Line3(a,b)}];
  function move(speed,direction,frames=50) {
    const state={position:new Vector3(),up:up.clone(),forward:new Vector3(1,0,0),velocity:new Vector3(),distance:0};
    for(let i=0;i<frames;i++)advanceWalker(state,direction,1/60,network,speed);
    return state;
  }
  const walk=move(WALK_SPEED,new Vector3(1,0,0));
  const run=move(RUN_SPEED,new Vector3(1,0,0));
  const diagonal=move(RUN_SPEED,new Vector3(1,0,1));
  assert.ok(run.distance > walk.distance*1.8);
  assert.ok(Math.abs(run.distance-diagonal.distance)<.02);
  assert.ok(move(RUN_SPEED,new Vector3(0,0,1),200).position.z<=3.51);
});

test("all illustrated districts keep a normal reading address and a playable return origin", () => {
  for(const [id,place] of Object.entries(islandVisits)){
    const href=new URL(guideVisitHref(id,12,"agent systems"),"http://localhost");
    assert.equal(href.pathname,"/simulation");assert.equal(href.searchParams.get("stop"),place.stop);
    assert.equal(href.searchParams.get("book"),id);
    assert.equal(guideAddress(id,12,"agent systems"),"/islands?island="+id+"&plate=12&q=agent+systems");
  }
});
