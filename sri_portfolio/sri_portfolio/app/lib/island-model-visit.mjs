import { sharedOriginalVisits } from "./shared-improvement-visits.mjs";
import { environmentStops } from "./island-compositions.mjs";
import { foundryPlateStops } from "./foundry-sample-quay.mjs";
import { woodlandPlateStops } from "./out-there-fieldworks.mjs";
import {waterfronts,waterfrontNumber,waterfrontSelection} from "./waterfront-workshops.mjs";
import {guideVisitHref} from "./island-art-guide.mjs";
import {modernPlateStop} from "./modern-island-art.mjs";

export function designModelHref(district,id,query="") {
  if(district==="home" && id==="home-quay-01") {
    const params=new URLSearchParams({from:"island-guide",island:"home",book:"home",plate:"1",stop:"quay-studio",inspect:"model"});
    if(query) params.set("q",query);
    return "/simulation?"+params;
  }
  const prefix="original-"+district+"-";
  return id.startsWith(prefix) ? plateModelHref(district,Number(id.slice(prefix.length)),query) : null;
}

export function plateModelHref(district,number,query="") {
  const site=waterfronts.find(s=>s.district===district);
  let stop=({foundry:foundryPlateStops,"out-there":woodlandPlateStops})[district]?.[number];
  if(site) {
    const workerStop=({home:{10:"print-window"},"after-hours":{13:"scenery-press"},fieldnotes:{10:"paper-mill"}})[district]?.[number];
    const id=number===1?site.slug:waterfrontNumber(site,number);
    stop=workerStop || environmentStops[district]?.[number] || (waterfrontSelection(site.region,id) ? id : null);
  }
  const shared=district==="shared" ? sharedOriginalVisits[number] : null;
  if(district==="shared") stop=shared?.stop || waterfronts.find(s=>s.district==="home")?.shore?.[number]?.id;
  stop=modernPlateStop(district,number) || stop;
  if(!stop) return null;
  const [url,q]=guideVisitHref(district,number,query).split("?");
  const params=new URLSearchParams(q);params.set("stop",stop);params.set("inspect","model");
  if(shared) params.set("island",shared.island);
  return url+"?"+params;
}
