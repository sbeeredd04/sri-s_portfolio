import { randomUUID } from "node:crypto";

const modes = new Set(["walk", "cable-car", "pilot-launch", "ferry-deck"]);
function validVector(value, length, limit) {
  return Array.isArray(value) && value.length === length && value.every(n => Number.isFinite(n) && Math.abs(n) <= limit);
}
export function validVisitorPose(pose) {
  return pose && modes.has(pose.mode) && validVector(pose.position,3,1500) &&
    validVector(pose.rotation,4,1.01) && Math.abs(Math.hypot(...pose.rotation)-1) < .03 &&
    Number.isFinite(pose.speed) && pose.speed >= 0 && pose.speed <= 10;
}

// One shared local server runs the bay. Entries expire when a tab closes or a connection drops.
export function createStationPresence(now = Date.now) {
  const clients = new Map();
  function prune() {
    const threshold = now() - 10000;
    for (const [token, client] of clients) if (client.seen < threshold) clients.delete(token);
  }
  function peers(except) {
    prune();
    return [...clients.values()].filter(client => client.id !== except)
      .map(({id,pose}) => ({id,...pose}));
  }
  function update({token, pose, leave} = {}) {
    prune();
    if (leave) {
      clients.delete(token);
      return {status:200, body:{peers:[]}};
    }
    if (!validVisitorPose(pose)) return {status:400,body:{error:"Invalid visitor pose"}};
    const current = clients.get(token);
    if (token && !current) return {status:410,body:{error:"Session expired"}};
    if (!current && clients.size >= 48) return {status:429,body:{error:"Bay at capacity"}};
    const client = current || {id:randomUUID()};
    if (current && now()-current.seen < 110) return {status:429,body:{error:"Update too soon"}};
    const key = token || randomUUID();
    client.seen = now();
    client.pose = {mode:pose.mode, position:pose.position, rotation:pose.rotation, speed:pose.speed};
    clients.set(key,client);
    return {status:200,body:{token:key,id:client.id,peers:peers(client.id)}};
  }
  return {peers,update};
}
