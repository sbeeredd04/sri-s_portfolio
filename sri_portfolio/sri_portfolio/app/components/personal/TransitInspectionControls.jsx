"use client";
import {homeDockViews,sharedRideViews,transferQuayViews} from "../../lib/shared-improvement-visits.mjs";

const transferLines=[
  ["projects","The Foundry"],["studio","Home"],["entertainment","After Hours"],
  ["trail","Out There"],["future","Fieldnotes"],
];
export default function TransitInspectionControls({stop,visit,travel,playing,pause,seatDown,onSeat}) {
  const ride=sharedRideViews[stop]?.ride;
  const atQuay=Object.hasOwn(transferQuayViews,stop);
  const atHome=Object.hasOwn(homeDockViews,stop);
  const stops=atHome?Object.entries(homeDockViews):atQuay?Object.entries(transferQuayViews):Object.entries(sharedRideViews).filter(([,view])=>view.ride===ride);
  return <nav className="cable-window-controls transit-inspections" aria-label="Transfer inspection">
    <label>Inspect <select id="transfer-inspect" value={stop} onChange={e=>visit(e.target.value)}>
      {stops.map(([id,view])=><option key={id} value={id}>{view.label}</option>)}
    </select></label>
    {stop==="ferry-transfer" && <label>Transfer to <select aria-label="Island destination" value="" onChange={e=>travel(e.target.value)}>
      <option value="" disabled>Choose an island</option>
      {transferLines.map(([id,label])=><option key={id} value={id}>{label}</option>)}
    </select></label>}
    {stop==="ferry-seat" && <button aria-pressed={seatDown} onClick={onSeat}>{seatDown?"Stow the seat":"Lower the seat"}</button>}
    {ride && <button onClick={pause}>{playing?"Pause ride":"Resume ride"}</button>}
    <button onClick={()=>visit(ride || "arrival")}>{atQuay?"Back to the Foundry":atHome?"Back to the ferry pier":ride==="cable-car"?"Back inside the car":ride==="ferry-deck"?"Back to ferry deck":"Back to the helm"}</button>
  </nav>;
}
