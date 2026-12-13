const targets = [
  [/^Agentex_(?!Approach)/i, "agentex", "Agentex"],
  [/^GitCue_(?!Approach)/i, "gitcue", "GitCue"],
  [/^Mesa_(?!Approach)/i, "mesa", "Mesa"],
  [/^csDNA_(?!Approach)/i, "csdna", "csDNA"],
  [/^Made_Workshop/, "workshop-class", "SoDA’s workshop"],
  [/^SoDA_(?!Approach)/i, "soda", "SoDA"],
  [/^Made_Hall_(TerrainModel|Watershed)$/, "prototype-bench", "The watershed model"],
  [/^(Made_Hall_|Made_HackathonHall)/, "hackathons", "Hackathon hall"],
  [/^Made_Mobile(?!_Approach)/, "mobile", "iPhone studio"],
  [/^Made_PierHouse/, "workbench", "The workbench"],
  [/^(Made_SetScreen|Made_FilmSet|Made_Crane)/, "keynote", "Keynote stage"],
  [/^Made_Tools/, "tools", "Tools of the trade"],
];
export function foundryMeshTarget(name) {
  return targets.find(([pattern]) => pattern.test(name));
}
export function foundryVisitTarget(node) {
  for (let n = node; n; n = n.parent) {
    const match = n.userData?.foundryVisit
      ? targets.find(([, id]) => id === n.userData.foundryVisit)
      : foundryMeshTarget(n.name);
    if (match) return match;
  }
  return null;
}
