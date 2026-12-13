import {quaySubjects,quayCrewPlacements} from "../../lib/foundry-sample-quay.mjs";
import {foundryOperations,foundryStudyByStop} from "../../lib/foundry-improvements.mjs";

export default function FoundryQuayControls({stop, aligned, lifted, transferred, returnToWaterLanding, visit, change}) {
  const counter=stop==="optics-counter" || stop==="optics-seated";
  return <nav className="sample-quay-controls" aria-label="Sampling quay">
    {(quaySubjects[stop] || stop==="sample-quay") && <select id="quay-subject" aria-label="Explore the receiving quay" value={quaySubjects[stop] ? stop : ""} onChange={e=>visit(e.target.value)}>
      <option value="" disabled>Explore the quay</option>
      <optgroup label="Warehouse and equipment">{Object.values(quaySubjects).filter(s=>!s.setting && !s.finish && (s.plate<29 || s.plate>34)).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>
      <optgroup label="Materials">{Object.values(quaySubjects).filter(s=>s.finish || s.plate>=29 && s.plate<=34).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>
      <optgroup label="Working quay">{Object.values(quaySubjects).filter(s=>s.setting).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>
      <optgroup label="Quay crew">{quayCrewPlacements.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>
    </select>}
    {quaySubjects[stop] ? <>
      {["alignment-ring","specimen-cradle"].includes(stop) &&
        <button id="quay-align" aria-pressed={aligned} onClick={()=>change("quay-optics",!aligned)}>{aligned ? "Reset the alignment" : "Turn the alignment ring"}</button>}
      {stop==="berth-hoist" && <button id="quay-transfer" aria-pressed={transferred} onClick={()=>change("quay-transfer",!transferred)}>{transferred ? "Return the carriage" : "Traverse the berth"}</button>}
      {stop==="berth-hoist" && <button id="quay-lift" aria-pressed={lifted} onClick={()=>change("quay-gantry",!lifted)}>{lifted ? "Lower the sample tray" : "Raise the sample tray"}</button>}
      <button onClick={()=>visit("sample-quay")}>Back to the sample quay</button>
    </> : stop==="sample-quay" ? <>
      <button id="quay-inspect" onClick={()=>visit("optics-counter")}>Inspect the optics bench</button>
      <button id="quay-roam" onClick={()=>visit("roam:sample-quay")}>Walk the street</button>
      <button id="quay-line" onClick={()=>visit("quay-access-gate")}>Visit the calibration line</button>
      <button id="quay-berth" onClick={()=>visit("sample-launch")}>Visit the sample berth</button>
      <button onClick={()=>visit("arrival")}>Back to the Foundry</button>
    </> : counter ? <>
      <button id="quay-align" aria-pressed={aligned} onClick={()=>change("quay-optics",!aligned)}>
        {aligned ? "Reset the alignment" : "Turn the alignment ring"}
      </button>
      <button id="quay-eye" onClick={()=>visit(stop==="optics-seated" ? "optics-counter" : "optics-seated")}>
        {stop==="optics-seated" ? "Standing view" : "Seated view"}
      </button>
      <button onClick={()=>visit("sample-quay")}>Back to the sample quay</button>
    </> : <>
      <button id="quay-lift" aria-pressed={lifted} onClick={()=>change("quay-gantry",!lifted)}>
        {lifted ? "Lower the sample tray" : "Raise the sample tray"}
      </button>
      <button onClick={()=>visit(returnToWaterLanding ? "water-landing" : "sample-quay")}>
        {returnToWaterLanding ? "Back to the water landing" : "Back to the sample quay"}
      </button>
    </>}
  </nav>;
}

export function FoundryInstrumentControls({stop,values,visit,change,onDirectory}) {
  const current=foundryStudyByStop[stop];
  if (!current) return null;
  const actions=foundryOperations[current.number],active=Boolean(values["line-"+current.number]);
  return <nav className="sample-quay-controls" aria-label="Calibration line">
    <select id="line-station" aria-label="Inspect a device or print" value={stop} onChange={e=>visit(e.target.value)}>
      {Object.values(foundryStudyByStop).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
    </select>
    {current.number===10 && <button onClick={onDirectory}>Open project directory</button>}
    {actions && <button id="line-operate" aria-pressed={active} onClick={()=>change("line-"+current.number,!active)}>{actions[Number(active)]}</button>}
    <button onClick={()=>visit("sample-quay")}>Back to the sample quay</button>
  </nav>;
}
