// Coordinates on vehicles use the same sprung and heaving frame as their passengers.
export const sharedRideViews = {
  "ferry-seat": {ride:"ferry-deck",label:"The folding deck seat",position:[-1.12,2.08,-4.69],target:[-.56,1.34,-3.93],fov:44},
  "cable-grip": {ride:"cable-car",label:"Cable grip and bell",position:[-.86,3.06,.88],target:[0,2.49,.02],fov:33},
  "cable-loop": {ride:"cable-car",label:"The standing strap",position:[-.06,1.57,.06],target:[-.48,1.73,-.42],fov:38},
  "cable-step": {ride:"cable-car",label:"The boarding threshold",position:[.18,.77,.26],target:[0,.18,1.00],fov:45},
  "launch-guard": {ride:"pilot-launch",label:"The stern guard",position:[-1.56,1.02,-4.01],target:[-.07,.41,-2.53],fov:41},
  "ferry-fender": {ride:"ferry-deck",label:"The fender lashing",position:[-3.05,1.25,-4.11],target:[-1.82,.68,-3.79],fov:40},
  "launch-binnacle": {ride:"pilot-launch",label:"The compass hood",position:[-.45,1.27,-1.46],target:[-.32,.996,-.818],fov:35},
};
const shot=(label,position,target,fov,portraitFov,phoneEye=position)=>({label,position,target,fov,portrait:{position:phoneEye,target,fov:portraitFov}});
export const transferQuayViews={
  "ferry-transfer":shot("The island transfer board",[-7.40,3.33,41.02],[-7.31,3.15,43.32],45,64,[-7.55,3.32,40.15]),
  "carriage-bay":shot("Sprung transfer truck",[-2.52,2.65,42.89],[-1.12,2.15,42.34],46,67,[-2.62,2.85,43.58]),
  "quay-conduit":shot("The quay conduit",[-3.32,2.33,43.92],[-1.22,1.91,43.14],31,42),
  "ramp-hinge":shot("The boarding hinge",[-4.43,2.92,41.74],[-5.09,1.96,42.24],38,48),
  "berth-light":shot("The berth lights",[-5.47,3.13,42.06],[-5.59,2.81,43.53],32,44),
};
// Names here are public island slugs; stop registries use internal scene names.
const home=stop=>({island:"home",stop}), quay=stop=>({island:"foundry",stop}), trail={island:"out-there",stop:"field-jetty"};
export const homeDockViews={
  "pier-shelter":shot("The sheltered bench",[7.36,3.06,67.78],[9.78,2.69,69.33],54,64),
  "pier-fenders":shot("The adjustable fenders",[1.70,2.52,72.68],[3.19,1.15,71.41],45,61,[1.63,2.55,73.11]),
  "pier-cleat":shot("The mooring hitch",[2.94,2.34,70.24],[2.17,1.55,70.97],37,50),
  "pier-footlight":shot("The pier footlight",[4.93,2.46,68.47],[3.83,1.76,68.28],42,56),
};
export const sharedOriginalVisits={
  9:home("ferry-deck"),10:quay("ramp-hinge"),11:home("pier-fenders"),13:home("pier-cleat"),
  14:home("pier-shelter"),17:home("ferry-seat"),18:home("pier-footlight"),
};
export const transitMarker={
  "cable-grip":"SummitGripPawlAndBell","cable-loop":"StrapPivotFerrules","cable-step":"CabinFlushThresholdPlate",
  "launch-guard":"LaunchOpenSternPropellerGuard","launch-binnacle":"LaunchBinnacleHoodAndControlHead",
  "ferry-fender":"FerryRubbingBandAndBraidedFender","ferry-seat":"FerrySeatFoldingLeaf",
  "ferry-transfer":"FiveIslandTransferPrint","carriage-bay":"QuayCableTransferTruck","quay-conduit":"TransferInspectionConduit",
  "ramp-hinge":"FerryRampTwinPinsAndReturns","berth-light":"PortChannelGreen","pier-shelter":"HomeShelterBentKneesAndBackrest",
  "pier-fenders":"AdjustableFenderPair","pier-cleat":"DressedFigureEightSpringLine","pier-footlight":"SaltPierCutoffBollards",
};
export const sharedImprovementVisits={
  3:home("cable-grip"),4:quay("carriage-bay"),5:home("cable-loop"),6:home("cable-step"),
  7:quay("quay-conduit"),8:trail,9:trail,10:quay("ramp-hinge"),11:home("launch-guard"),
  12:home("ferry-fender"),13:home("launch-binnacle"),14:trail,15:quay("ramp-hinge"),
  16:quay("berth-light"),17:quay("ferry-transfer"),
};
