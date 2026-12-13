import {editionNumber,waterfrontNumber,waterfrontStudyId} from "../../lib/waterfront-workshops.mjs";

export default function WaterfrontControls({selected,active,onChange,onVisit,meetResident}) {
  const {site,number,bay}=selected;
  const hero=editionNumber(site);
  const street=number===1;
  const inRoom=Object.entries(site.studies).filter(([,study])=>study.bay===bay);
  if(selected.shore) {
    const circuit=Object.values(site.shore);
    const next=circuit[(circuit.findIndex(item=>item.id===selected.shore.id)+1)%circuit.length];
    return <nav className="cable-window-controls shore-walk-actions" aria-label={selected.shore.title}>
      <button id="waterfront-action" onClick={()=>onVisit(next.id)}>{next.title}</button>
      <button onClick={()=>onVisit(site.slug)}>Back to {site.name}</button>
    </nav>;
  }
  if(selected.study) {
    const activeIndex=inRoom.findIndex(([n])=>Number(n)===number);
    const next=inRoom.length>1 ? inRoom[(activeIndex+1)%inRoom.length] : null;
    return <nav className="cable-window-controls shore-walk-actions" aria-label={selected.study.title}>
      <button id="waterfront-action" onClick={()=>onVisit(waterfrontNumber(site,bay+2))}>Back to {site.shops[bay]}</button>
      {next && <button onClick={()=>onVisit(waterfrontStudyId(site,Number(next[0])))}>{next[1].title}</button>}
      <button onClick={()=>onVisit(site.slug)}>Back to {site.name}</button>
    </nav>;
  }
  return <nav className="cable-window-controls shore-walk-actions" aria-label={site.name}>
    {street
      ? <button id="waterfront-action" onClick={()=>onVisit(waterfrontNumber(site,hero))}>Visit the {site.shops[site.hero].toLowerCase()}</button>
      : number===hero
        ? <button id="waterfront-action" aria-pressed={active} onClick={onChange}>{active?site.worked:site.work}</button>
        : <button id="waterfront-action" onClick={()=>onVisit(waterfrontNumber(site,2+(bay+1)%8))}>Next workshop</button>}
    {number>=2 && number<=9 && inRoom.length>0 && <button onClick={()=>onVisit(waterfrontStudyId(site,Number(inRoom[0][0])))}>{inRoom[0][1].title}</button>}
    {meetResident}
    {street && site.district!=="fieldnotes" && <button id="waterfront-meet" onClick={()=>onVisit(waterfrontNumber(site,site.district==="home"?13:11))}>{site.district==="home"?"Meet the courier":"Meet the record collector"}</button>}
    {street ? <button onClick={()=>onVisit(waterfrontNumber(site,2))}>Browse the workshops</button>
      : <button onClick={()=>onVisit(site.slug)}>Back to {site.name}</button>}
    {street && site.shore && <button onClick={()=>onVisit(site.shore[20].id)}>Watch the shore</button>}
    {street && <button onClick={()=>onVisit("roam:waterfront")}>Walk or run here</button>}
    {street && <button onClick={()=>onVisit(site.portal)}>Back to {site.district==="home"?"Sri’s house":site.district==="after-hours"?"scenic shop":"paper mill"}</button>}
  </nav>;
}
