import plans from "./waterfront/sites.json" with {type:"json"};

export const waterfronts = Object.entries(plans).map(([district, plan]) => ({district,...plan}));
export const waterfrontFor = region => waterfronts.find(site => site.region === region);
export const waterfrontNumber = (site, n) => site.slug + "-" + String(n).padStart(2,"0");
export const waterfrontStudyId = (site, n) => site.slug+"-study-"+String(n).padStart(2,"0");
export function waterfrontSelection(region, stop) {
  const site = waterfrontFor(region);
  if (!site || !stop) return null;
  if (stop === site.slug) return {site,number:1,bay:-1};
  const shore=Object.entries(site.shore||{}).find(([,view])=>view.id===stop);
  if(shore) return {site,number:Number(shore[0]),bay:-1,shore:shore[1]};
  const studyKey = site.slug+"-study-";
  if (stop.startsWith(studyKey)) {
    const number = Number(stop.slice(studyKey.length));
    const study = site.studies[number];
    return study && stop===waterfrontStudyId(site,number) ? {site,number,bay:study.bay,study} : null;
  }
  const number = Number(stop.slice(site.slug.length+1));
  if (stop !== waterfrontNumber(site,number)) return null;
  const bay = number >= 2 && number <= 9 ? number-2 : number>=10 && number<=17 ? number-10 : number >= 18 && number <= 23 ? site.equipment[number-18] : number >= 35 && number <= 40 ? site.details[number-35] : undefined;
  return bay === undefined ? null : {site,number,bay};
}
export function waterfrontInteriorDepth(region,stop) {
  const selection=waterfrontSelection(region,stop);
  if(!selection || selection.shore) return null;
  if(selection.study) {
    const exterior={home:[27,28,29],"after-hours":[27,28,29,30],fieldnotes:[]};
    return exterior[selection.site.district].includes(selection.number) ? null : 36;
  }
  return selection.number>=10 ? 36 : null;
}
export function streetPoint(site,x,y,z) {
  const [ox,oy,oz]=site.origin, c=Math.cos(site.yaw), s=Math.sin(site.yaw);
  return [ox+c*x+s*z,oy+y,oz-s*x+c*z];
}
export function shopPoint(bay,x,y,z) {
  const facing = bay%2 ? -1 : 1;
  return [5.6+11.1*Math.floor(bay/2)+facing*x,y,-facing*3.68+facing*z];
}
export function workPosition(site,number) {
  const detail = number>=35;
  if (site.district==="home" && number===19) return [.42,.18,-1.43];
  if (site.district==="home" && number===20) return [2.38,.18,-1.43];
  if (site.district==="fieldnotes" && number===20) return [1.55,.18,-2.70];
  return [detail?1.70:-.92,.18,detail?-.83:-1.43];
}
export const editionNumber = site => site.district==="home" ? 23 : 19;
export function waterfrontPractical(region,stop) {
  const selected=waterfrontSelection(region,stop);
  if(!selected) return null;
  const {site,bay,study,number}=selected;
  if(selected.shore) return {
    position:streetPoint(site,44.48,1.68,-1.99),color:"#fff0cf",intensity:37,distance:12,decay:1.72,
  };
  if(!study || study.eye) return null;
  const print=number>=33;
  const local=shopPoint(bay,study.x,print?2.51:2.49,study.z+(print?.244:.20));
  const color=site.district==="home"?"#ffe2bc":site.district==="after-hours"?"#ffe3bf":"#fff3e0";
  return {
    local,position:streetPoint(site,...local),target:streetPoint(site,...shopPoint(bay,...studyTarget(study))),
    color,intensity:print?4:16,distance:4.4,angle:print?1.08:.99,penumbra:.72,
  };
}
export function studyTarget(study) {
  const [dx,dy,dz]=study.focus || [0,study.height,0];
  return [study.x+dx,(study.base??.18)+dy,study.z+dz];
}
export function waterfrontCamera(region,stop,portrait) {
  const selected=waterfrontSelection(region,stop);
  if (!selected) return null;
  const {site,bay,number}=selected;
  let position, target, fov;
  if (selected.shore) {
    position=selected.shore.eye;target=selected.shore.target;
    fov=number===12 ? (portrait?34:27) : number===20 ? (portrait?38:30) : (portrait?67:58);
  } else if (selected.study?.eye) {
    const {study}=selected;
    const [dx,dy,dz]=study.eye;
    target=shopPoint(bay,...studyTarget(study));
    position=shopPoint(bay,study.x+dx,study.base+dy,study.z+dz);
    fov=portrait?67:49;
  } else if (selected.study) {
    const {x,z,height}=selected.study;
    const edition = number>=33;
    const subjectY=.18+height;
    target=shopPoint(bay,x,subjectY,z+(edition?.034:0));
    position=shopPoint(bay,x+(edition?.07:-Math.sign(x)*.38),subjectY+(edition?.06:.57),z+(edition?1.76:portrait?2.32:1.90));
    if ((site.district==="home" && number===15) || (site.district==="after-hours" && number===13)) {
      // The winding gear and stage-material store occupy the street-facing side of these bays.
      position=shopPoint(bay,x-Math.sign(x)*1.42,subjectY+.42,z+.78);
    }
    fov=portrait ? (edition?73:78) : (edition?47:51);
  } else if (number===1) {
    const nearBay = site.district==="home"?3:site.district==="after-hours"?1:0;
    position=shopPoint(nearBay,-4.5,1.70,3.50);
    target=shopPoint(nearBay,1.7,1.55,-.32);
    fov=portrait?77:64;
  } else if (number<=9) {
    position=shopPoint(bay,portrait?-.60:-1.52,1.74,portrait?5.85:4.65);
    target=shopPoint(bay,0,1.69,-.30); fov=portrait?81:65;
  } else if (number===11 && site.district==="after-hours") {
    // Look past the near edge of the LP so the host can show both his face and the record.
    const yaw=.24, c=Math.cos(yaw), s=Math.sin(yaw);
    position=shopPoint(bay,1.12+c*1.04+s*1.45,.185+1.70,-1.71-s*1.04+c*1.45);
    target=shopPoint(bay,1.12+s*.10,.185+1.35,-1.71+c*.10); fov=portrait?55:43;
  } else if (number<=17) {
    position=shopPoint(bay,1.50,1.55,portrait?.11:-.05);
    target=shopPoint(bay,1.12,1.52,-1.71); fov=portrait?55:44;
  } else {
    const [x,,z]=workPosition(site,number);
    const press=site.district==="fieldnotes" && number===19;
    position=shopPoint(bay,x+(press?-.36:.67),press?1.84:1.73,z+(press?1.31:portrait?2.28:2.03));
    target=shopPoint(bay,x-(press?.25:.05),press?1.08:1.24,z); fov=portrait?75:56;
  }
  return {position:streetPoint(site,...position),target:streetPoint(site,...target),fov};
}
export function waterfrontStopList(site) {
  const numbers = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,35,36,37,38,39,40];
  const original=numbers.map(n=>{
    const id=n===1?site.slug:waterfrontNumber(site,n);
    const {bay}=waterfrontSelection(site.region,id);
    const label=site.district==="home" && n===13 ? "Meet the courier" : site.district==="after-hours" && n===11 ? "Meet the record collector" : n===1?site.name:site.shops[bay];
    return {id,label,title:label,purpose:n===1?"Waterfront workshops":site.name,compact:true,promoted:false,
      ...waterfrontCamera(site.region,id,false),portrait:waterfrontCamera(site.region,id,true)};
  });
  const studies=Object.entries(site.studies).map(([n,study])=>{
    const id=waterfrontStudyId(site,Number(n));
    return {id,label:study.title,title:study.title,purpose:site.shops[study.bay],compact:true,promoted:false,
      ...waterfrontCamera(site.region,id,false),portrait:waterfrontCamera(site.region,id,true)};
  });
  const shore=Object.values(site.shore||{}).map(view=>({id:view.id,label:view.title,title:view.title,purpose:site.name,
    compact:true,promoted:false,...waterfrontCamera(site.region,view.id,false),portrait:waterfrontCamera(site.region,view.id,true)}));
  return [...original,...studies,...shore];
}
export function waterfrontPaths(site) {
  const point=(x,z,h=.032)=>streetPoint(site,x,h,z);
  const side=site.district==="fieldnotes"?1:-1;
  const foot=point(-2,side*10.30,.02);
  const segments=[
    {a:site.landing,b:foot,width:2.24,kind:"gangway"},
    {a:foot,b:point(-2,0),width:2.14,kind:"apron"},
    {a:point(-2,0),b:point(43,0),width:3.04,kind:"street"},
  ];
  for (let bay=0;bay<8;bay++) {
    const [x,,z]=shopPoint(bay,0,0,0);
    segments.push({a:point(x,0),b:point(x,z*.92),width:1.64,kind:"door"},
      {a:point(x,z*.92),b:point(x,z*1.14,.185),width:1.34,kind:"sill"});
  }
  return segments;
}
