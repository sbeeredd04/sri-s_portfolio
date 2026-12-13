import {quayFinishStops} from "./foundry-sample-quay.mjs";
import {activityStops} from "./island-compositions.mjs";
import {sharedImprovementVisits} from "./shared-improvement-visits.mjs";
import {foundryImprovementStops} from "./foundry-improvements.mjs";
import {islandVisits} from "./island-art-guide.mjs";

import {waterfronts,waterfrontStudyId} from "./waterfront-workshops.mjs";
import {additionalCrew,foundryFittingStops} from "./resident-visits.mjs";

export function studyAddress(island,plate=1,query="") {
  const p=new URLSearchParams({island,plate:String(plate)});
  if(query)p.set("q",query);
  return "/islands/studies?"+p;
}
const verifiedStops={
  home:{1:"lantern-row-13",5:"lantern-row-13",6:"lantern-row-13",7:"lantern-row-13",8:"lantern-row-13",
    21:"promenade",22:"summit-door",23:"dispatch",24:"summit-door",25:"bookshelf",26:"summit-door",37:"lantern-row-23"},
  foundry:{...foundryImprovementStops,1:"meet-calibrator",...foundryFittingStops,
    ...quayFinishStops},
  "after-hours":{1:"b-side-pier-11",5:"meet-skate-instructor",6:"b-side-pier-11",7:"b-side-pier-11",8:"meet-skate-instructor",
    21:"scenery-shop",22:"b-side-pier-18",23:"rowing-gallery",24:"listening",25:"cinema",26:"ticket-cart",37:"b-side-pier-19"},
  "out-there":{
    1:"meet-ranger",5:"meet-ranger",6:"meet-ranger",7:"meet-ranger",8:"meet-ranger",9:"bark-shelter",10:"redwood-roots",11:"bark-shelter",12:"redwood-roots",13:"redwood-roots",14:"bark-shelter",15:"bark-shelter",16:"bark-shelter",
    21:"redwood-roots",22:"bark-shelter",23:"creek-survey",24:"alder-fork",25:"wetland-seep",26:"bark-shelter",
    27:"wetland-seep",28:"field-jetty",29:"stone-overlook",30:"field-jetty",31:"field-jetty",32:"storm-shelter",
    33:"field-proof-fern",34:"field-proof-nest",35:"field-proof-leaf",36:"field-proof-creek",
  },
  shared:{1:"meet-deck-officer",2:"meet-ferry-passenger"},
  fieldnotes:{1:"meet-papermaker",5:"meet-papermaker",6:"proof-lane-12",7:"meet-papermaker",8:"meet-editorial-photographer",
    21:"field-album",22:"broadside",23:"broadside",24:"chart",25:"paper-mill",26:"field-album",37:"proof-lane-19"},
};
export function studyWorldLink(district,number,query="") {
  const site=waterfronts.find(s=>s.district===district);
  const visitor=additionalCrew.find(person=>person.district===district && person.number===number);
  const shared=district==="shared" ? sharedImprovementVisits[number] : null;
  const stop=shared?.stop || visitor?.id || activityStops[district]?.[number] || (site?.studies[number] && waterfrontStudyId(site,number)) || verifiedStops[district]?.[number];
  if(!stop)return null;
  const p=new URLSearchParams({island:shared?.island||islandVisits[district].island||district,stop,from:"study-guide",book:district,plate:String(number)});
  if(query)p.set("q",query);
  return "/simulation?"+p;
}
