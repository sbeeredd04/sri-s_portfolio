"use client";
import { useEffect, useRef } from "react";
import { floorRun } from "../../lib/foundry-run-floor.mjs";

export default function FoundryRunControls({stage, onStage, onBack, onProject}) {
  const group=useRef();
  const run=floorRun(stage);
  useEffect(()=>{
    group.current?.querySelector("button")?.focus({preventScroll:true});
  },[stage]);
  return <div className="foundry-run-controls">
    <p role="status" aria-live="polite">{run.description}</p>
    <div ref={group} className="arrival-actions">
      {run.actions.map(([next,label],i)=><button key={next} className={i===0?"stop-story":"walk-here"} onClick={()=>onStage(next)}>{label}</button>)}
    </div>
    <div className="arrival-actions">
      {stage==="release"&&<button className="walk-here" onClick={onProject}>Try the Aether route table</button>}
      <button className="walk-here" onClick={onBack}>Back to the quay</button>
    </div>
  </div>;
}
