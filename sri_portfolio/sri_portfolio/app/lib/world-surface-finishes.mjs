// Coordinates refer to authored object metres. GLB mesh quantization is undone
// before these masks run, so the selected worktop, siding and hardware stay put.
const up = "sn.y > .72";
const at = (x0,y0,z0,x1,y1,z1) => `within(sp,vec3(${x0},${y0},${z0}),vec3(${x1},${y1},${z1}))`;
const spec = (id, metres, options = {}) => ({ id, metres, ...options });
const casework = [
  spec("home-24",1.12,{where:at(1.42,-.03,-6.27,2.58,.13,-4.87)+" && "+up,tint:.78}),
  spec("home-25",.16,{where:at(-6.66,.050,.441,-3.34,1.067,1.51),tint:.62}),
  spec("home-26",.93,{where:at(-7.71,1.014,-3.69,-2.69,1.036,-2.31)+" && "+up,tint:.85}),
];
const paper = (id,hex,metres) => spec(id,metres,{pigments:hex,tint:.15});
const roller = spec("fieldnotes-23",.18,{pigments:["#b69a76"],tint:.62,geometrySpace:true});
const districtOf = {
  studio:"home", projects:"foundry", court:"after-hours", entertainment:"after-hours",
  trail:"out-there", future:"fieldnotes",
};
export const worldFinishHosts = {
  Home_HarborPromenade:[spec("home-21",1.14,{where:up,tint:.36})],
  House_CopperPrintPorch:[spec("home-22",.42,{relief:.105,where:at(-.51,.13,-6.647,4.97,2.66,-6.580)+" && (sp.x < 1.36 || sp.x > 2.64)",tint:.025})],
  Dispatch_DocksAndCable:[spec("home-23",.12,{where:at(2.42,3.97,60.18,4.97,4.91,61.48),pigments:["#8d493e","#536674"],tint:.53})],
  Summit_CraftAndInteriors:casework,
  HomeReadingSofa_fabric:[spec("home-25",.16,{tint:.55,geometrySpace:true})],
  FS03_AgentexArchitecturalProfile:[spec("foundry-21",.64,{pigments:["#e2dfcf","#eeebdd"],tint:.23})],
  FS09_LappedCeramicJamb:[spec("foundry-21",.64,{tint:.23})],
  FS09_ReceivingWarehouseAndNorthApron:[spec("foundry-21",.64,{pigments:["#e2dfcf"],tint:.23})],
  FS35_AdjustableSpecimenCradle:[
    spec("foundry-22",.23,{pigments:["#92a3a1","#426f83"],tint:.48}),
    spec("foundry-23",.22,{pigments:["#183547"],where:at(.72,.976,-.92,2.19,1.081,-.30),tint:.58})
  ],
  Optics_CleanFloor:[spec("foundry-24",.72,{where:up,tint:.63})],
  FS40_SeatedHeightInspectionCounter:[spec("foundry-25",.40,{where:"sp.y > .822 && sn.y > .65",tint:.70})],
  Quay_TactileApproach:[spec("foundry-26",.224,{uv:"sp.xz",tint:.29})],
  AfterHours_KayakJetty:[spec("after-hours-21",1.13,{where:up,uv:"sp.zx",pigments:["#ab805b"],tint:.25})],
  Scenery_EntryWalk:[spec("after-hours-21",.88,{where:up,uv:"sp.zx",tint:.065,relief:.28})],
  Skate_ReplaceableToeStops:[spec("after-hours-22",.018,{tint:.45})],
  BoatClub_ClubJoinery:[spec("after-hours-23",.26,{where:"sp.x > 3.80 && sp.x < 4.10 && abs(sp.y-1.62)<.014 && (abs(sp.z+9.89)<.15 || abs(sp.z+6.04)<.15) && sn.y>.86",tint:.59})],
  Pier_ConsoleCorkBaffles:[spec("after-hours-24",.34,{tint:.72})],
  Pier_CinemaSeatMohair:[spec("after-hours-25",.11,{tint:.30,geometrySpace:true})],
  Ticket_CarriageAndApron:[spec("after-hours-26",.15,{where:"sp.y > 2.2 && abs(abs(sp.z)-.816)<.014",pigments:["#a95249"],tint:.76})],
  DouglasFirSnag:[spec("out-there-21",.63,{where:"abs(sn.y)<.72",tint:.45})],
  MossCushions_Grove:[spec("out-there-22",.52,{where:"sn.y > .12",uv:"sp.xz",tint:.40})],
  WetBankBootTread:[spec("out-there-23",1,{uv:"sAuthoredUV",one:true,tint:.70})],
  SplitAlderRounds:[spec("out-there-24",.32,{where:"dot(sn,vec3(.51,.85,.10))>.87",uv:"vec2(dot(sp,vec3(.857,-.514,0.)),dot(sp,vec3(.051,.086,-.995)))",tint:.55})],
  Seep_Gravel:[spec("out-there-25",.44,{where:"sn.y > .25",uv:"sp.xz",tint:.52})],
  LitterFernMargin_Grove:[spec("out-there-26",.66,{where:"abs(sn.y) > .12",uv:"sp.xz",tint:.46})],
  Fieldnotes_FolioLeavesAndCase:[
    paper("fieldnotes-21",["#e8d8b1","#f4e9cc","#cdb88f"],.19),
    paper("fieldnotes-26",["#42596a","#314454"],.12)
  ],
  Fieldnotes_EstuaryOverprint:[spec("fieldnotes-22",1,{uv:"sAuthoredUV",one:true,tint:1})],
  Bookstall_ProofRoller:[roller],Fieldnotes_ProofCrank:[roller],
  Fieldnotes_WallChartBacking:[spec("fieldnotes-24",.34,{tint:.72,geometrySpace:true})],
  PaperMill_EntryWalk:[spec("fieldnotes-25",.69,{where:up,tint:.74})],
  Made_FerryGangway:[spec("shared-15",.39,{where:"sp.x > -5.06 && sp.x < -2.94 && sn.y>.85",uv:"sp.xz",tint:.76})],
};
export function finishesForMesh(world,name) {
  const district=districtOf[world];
  if (!district) return;
  const rules=worldFinishHosts[name];
  if (rules && (rules[0].id.startsWith(district+"-") || district==="foundry" && name==="Made_FerryGangway")) return rules;
}
