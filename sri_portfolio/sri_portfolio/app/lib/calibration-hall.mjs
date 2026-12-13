import portal from "./calibration-portal.json" with {type:"json"};
import landing from "./calibration-landing.json" with {type:"json"};
import gaugeBench from "./gauge-bench.json" with {type:"json"};

// Foundry-local metres. The fitted apron begins beyond the east rock bluff.
export const hallCenter = [61, 2.24, 20];
const local = (x,y,z) => [hallCenter[0]+x,hallCenter[1]+y,hallCenter[2]+z];
export const hallIndex = [-2.91,1.91,portal.benchStation];
export const indexRestDegrees = 53;
export const hallSconces = [
  portal.southRib-portal.jambInset+portal.sconceOffset,
  portal.northRib+portal.jambInset-portal.sconceOffset,
].map(z=>[portal.sconceX-.12,portal.sconceHeight,z]);
// The receiving counter and upper-gallery fixtures, in hall-local metres.
export const gaugeLights = [
  ...[-.42,.42].map(offset=>[-10.71,2.31,-(gaugeBench.station+offset)]),
  [-10.67,4.40,-9.72], [-10.67,4.40,-13.37],
];
// Blender reflects the hall across X before glTF maps its Z-up scene to Y-up.
const [doorX,doorStation,doorHeight]=gaugeBench.doorEye;
const gaugeEye=local(-doorX,doorHeight,-doorStation);
export const gaugeDial=local(-gaugeBench.axis,gaugeBench.dialHeight,-(gaugeBench.station+gaugeBench.dialFaceOffset));
export const gaugePivot=[-gaugeBench.axis,gaugeBench.dialHeight,-(gaugeBench.station+gaugeBench.dialFaceOffset-.010)];
export const gaugeSampleMicrons=gaugeBench.sampleMicrons;
export const gaugeSampleAngle=-gaugeSampleMicrons/gaugeBench.micronsPerTick*gaugeBench.degreesPerTick*Math.PI/180;
export const hallDeck = {west:48,east:72,north:3,south:41,top:landing.bridge.soffit+landing.bridge.slabThickness};
export const hallBridge = {...landing.bridge,top:hallDeck.top};
export const hallWalk = [
  [38.6,2.217,37], [38.6,hallDeck.top+.004,34.45], [48.85,hallDeck.top+.004,34.45],
  [49.8,hallDeck.top+.004,31.05], local(-10.65,-.014,11.05),
  local(-8.445,.174,11.05), local(-6.85,.174,11.05), local(-4.52,.174,portal.benchStation),
];
export const hallWalkWidth=1.5;
export const landingWalkWidth=1.30;
const aisle=39.03,foot=landing.head-landing.going*landing.risers;
const rise=(hallDeck.top-landing.low)/landing.risers;
export const landingWalk=[
  hallWalk[2], [49.30,hallDeck.top,36.07], [59.10,hallDeck.top,36.07],
  [59.10,hallDeck.top,aisle], [landing.head,hallDeck.top,aisle],
  ...Array.from({length:landing.risers},(_,i)=>[
    landing.head-(i+.5)*landing.going, hallDeck.top-i*rise, aisle,
  ]),
  [foot-.5*landing.going,landing.low,aisle], [49.15,landing.low,aisle],
];
const shot=(label,position,target,fov,portraitPosition,portraitFov,portraitTarget=target)=>({
  label, position,target,fov,portrait:{position:portraitPosition,target:portraitTarget,fov:portraitFov},
});
export const hallViews = {
  "calibration-hall":shot("Calibration hall",
    [35.55,2.91,44.4],
    [57,6.6,25.7],44,
    [35.20,2.91,44.8],100,[57.0,6.1,24.5]),
  "bridge-bearing":shot("The bridge bearing",
    [48.25,landing.low+1.68,38.86],[hallBridge.eastBearing-.19,hallBridge.soffit-hallBridge.girderDepth+.012,hallBridge.south-hallBridge.girderInset+.205],53,
    [48.22,landing.low+1.68,39.24],70),
  "water-landing":shot("Water landing",
    [48.36,landing.low+1.62,39.77], [54.20,landing.low+1.02,40.32], 60,
    [48.20,landing.low+1.60,40.04], 78, [53.50,landing.low+.90,41.44]),
  "gauge-room":shot("Gauge room",
    gaugeEye,gaugeDial,43,gaugeEye,56),
  "calibration-glaze":shot("Ceramic arch foot",local(-12.45,2.25,16.7),local(-8.2,1.9,13.1),49,local(-12.75,2.25,16.6),64),
  "calibration-bench":shot("Optical calibration bench",local(-7.25,2.01,portal.benchStation+2.65),local(-.86,1.71,portal.benchStation-.06),45,
    local(-7.65,2.02,portal.benchStation+1.05),66),
};
