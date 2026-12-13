"use client";
import { useEffect, useRef, useState, Suspense } from "react";
import { useFrame } from "@react-three/fiber";
import { Quaternion, Vector3 } from "three";
import SoftHuman from "./SoftHuman";

const rideModes = new Set(["cable-car","pilot-launch","ferry-deck"]);
const colors = ["#b46a49","#397b80","#9d77b0","#638b73","#aea064"];
const seats = {
  "cable-car":[[-.48,.04,.2],[-.48,.04,-.32],[.48,.04,-.35]],
  "pilot-launch":[[.40,.09,-1.8],[.40,.09,-.95],[-.40,.09,-1.8]],
  "ferry-deck":[[-1.02,.88,-4.15],[0,.88,-4.26],[1.02,.88,-4.15]],
};

function Neighbor({person,seat,animate}) {
  const group = useRef(), ready = useRef(false);
  const motion = useRef({speed:0, stride:0});
  const target = useRef(new Vector3()), rotation = useRef(new Quaternion());
  const ride = rideModes.has(person.mode);
  useFrame(({scene,camera},dt) => {
    const node = group.current;
    if (!node || (!animate && ready.current)) return;
    if (ride) {
      const carrier = scene.getObjectByName("Station_Ride_" + person.mode);
      if (!carrier || !seats[person.mode][seat]) { node.visible=false;return; }
      carrier.localToWorld(target.current.fromArray(seats[person.mode][seat]));
      carrier.getWorldQuaternion(rotation.current);
    } else {
      target.current.fromArray(person.position); rotation.current.fromArray(person.rotation);
    }
    node.visible = camera.position.distanceToSquared(target.current) < 80*80;
    if (!ready.current || ride || node.position.distanceToSquared(target.current)>64) {
      node.position.copy(target.current); node.quaternion.copy(rotation.current); ready.current=true;
    } else {
      const t = 1-Math.exp(-dt*13);
      node.position.lerp(target.current,t); node.quaternion.slerp(rotation.current,t);
    }
    motion.current.speed = ride ? 0 : person.speed;
    motion.current.stride = Math.min(1, motion.current.speed/2.5);
  });
  const variant = parseInt(person.id.slice(-2),16);
  return <group name={"Station_Guest_"+person.id} ref={group} visible={false} userData={{walker:true}}>
    <SoftHuman animate={animate} color={colors[variant % colors.length]} variation={variant%4} motion={motion} seated={ride && person.mode!=="ferry-deck"}/>
  </group>;
}

export default function LiveVisitors({active,stop,animate}) {
  const [neighbors,setNeighbors] = useState([]);
  const token = useRef(null), self = useRef(null), packet = useRef(null);
  const phase = useRef(stop), last = useRef(new Vector3()), hasLast = useRef(false);
  const cameraPoint = useRef(new Vector3()), coords = useRef(new Vector3()), rotation = useRef(new Quaternion());
  useFrame(({scene,camera},dt) => {
    cameraPoint.current.copy(camera.position);
    const mode = stop.startsWith("roam") ? "walk" : rideModes.has(stop) ? stop : null;
    const node = mode && scene.getObjectByName(mode === "walk" ? "Station_LocalVisitor" : "Station_Ride_"+mode);
    if (!node || !active) {packet.current=null;hasLast.current=false;return;}
    node.getWorldPosition(coords.current); node.getWorldQuaternion(rotation.current);
    const speed = hasLast.current && phase.current===stop ? Math.min(10,coords.current.distanceTo(last.current)/Math.max(.001,dt)) : 0;
    last.current.copy(coords.current);hasLast.current=true;phase.current=stop;
    packet.current={mode,position:coords.current.toArray(),rotation:rotation.current.toArray(),speed};
  });
  useEffect(() => {
    if (!active) return;
    let closed = false, timer;
    const controller = new AbortController();
    function leave() {
      if (token.current) navigator.sendBeacon("/api/station-presence", JSON.stringify({token:token.current,leave:true}));
      token.current = self.current = null;
    }
    async function poll() {
      if (closed) return;
      try {
        if (!document.hidden) {
          const pose = packet.current;
          if (!pose && token.current) leave();
          const response = await fetch("/api/station-presence",{
            ...(pose ? {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:token.current,pose})} : {}),
            cache:"no-store",signal:controller.signal,
          });
          if (!closed && response.ok) {
            const data=await response.json();
            if (closed) return;
            if(data.token) {token.current=data.token;self.current=data.id;}
            const {x,y,z}=cameraPoint.current;
            const nearby=data.peers.map(person=>({person, d:(person.position[0]-x)**2+(person.position[1]-y)**2+(person.position[2]-z)**2}))
              .filter(({person,d})=> d < 80*80 || (pose && rideModes.has(pose.mode) && pose.mode===person.mode))
              .sort((a,b)=>a.d-b.d).slice(0,10).map(({person})=>person);
            setNeighbors(previous => !nearby.length && !previous.length ? previous : nearby);
          } else if (response.status===410) token.current=null;
        }
      } catch { /* An offline visitor can keep moving. */ }
      if (!closed) timer=setTimeout(poll, packet.current ? 230 : 1700);
    }
    poll();
    window.addEventListener("pagehide",leave);
    return () => {closed=true;clearTimeout(timer);controller.abort();leave();window.removeEventListener("pagehide",leave);};
  },[active]);
  if (!active) return null;
  const riders = neighbors.slice();
  if (self.current && packet.current) riders.push({id:self.current,mode:packet.current.mode});
  riders.sort((a,b)=>a.id.localeCompare(b.id));
  return <Suspense fallback={null}>{neighbors.map(person=><Neighbor key={person.id} person={person} animate={animate}
    seat={rideModes.has(person.mode) ? riders.filter(rider=>rider.mode===person.mode).findIndex(rider=>rider.id===person.id) : 0} />)}</Suspense>;
}
