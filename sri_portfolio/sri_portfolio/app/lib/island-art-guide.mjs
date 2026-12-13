export const islandVisits = {
  home: {name:"Home", stop:"summit-door", action:"Visit Sri’s house", note:"A steep street rises from the print pier to Sri’s front door. A framed photograph connects the people working below to the desk upstairs."},
  foundry: {name:"The Foundry", stop:"calibration-hall", action:"Visit the calibration hall", note:"Six studios surround the quay. On the east quay, enter the glazed calibration hall and set the optical bench to its reference mark."},
  "after-hours": {name:"After Hours", stop:"scenery-shop", action:"Visit the scenic print shop", note:"A stage cloth takes its second ink color beside the roller pavilion. The record booth, court and cinema give the pier a rhythm of its own."},
  fieldnotes: {name:"Fieldnotes", stop:"paper-mill", action:"Make a sheet of paper", note:"North light falls across a vat and a birch workbench. Lift a sheet, then follow the paper through the garden to the bookstall and Sri’s writing."},
  "out-there": {name:"Out There", stop:"survey-lodge", action:"Visit the survey lodge", note:"The ground changes from timber to fallen needles at the forest edge. A surveyor’s fern proof and the field photographer’s plate record two ways of looking."},
  shared: {name:"Across the bay", island:"home", stop:"pilot-launch", action:"Board the harbor launch", note:"The five districts share a working bay. Follow its planks, gangways and worn mooring lines aboard the launch."},
};
export const artKinds = {
  theme:"District study",architecture:"Buildings", character:"People", equipment:"Equipment", environment:"Environments", material:"Textures", detail:"Details",
};
export function guideAddress(island, number = 1, query = "") {
  const params = new URLSearchParams({island, plate:String(number)});
  if (query) params.set("q",query);
  return "/islands?" + params;
}
export function guideVisitHref(island, number, query = "") {
  const visit = islandVisits[island];
  const params = new URLSearchParams({from:"island-guide", island:visit.island || island, stop:visit.stop, book:island, plate:String(number)});
  if (query) params.set("q",query);
  return "/simulation?" + params;
}
