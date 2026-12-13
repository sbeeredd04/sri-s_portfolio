// Campus-local coordinates match the gauge, trolley rails and operator's desk.
export const gaugeFloor = {
  center: [-2.88, 6.41, -16.47], yaw: .54, trackOffset: .92, wheelLift: .102, operator: [-.14, 2.42, -16.83],
  // Both working views stand on the public plaza, beside the keynote screen.
  view: { position: [2.65, 3.90, -8.2], target: [-3.90, 4.61, -16.54], fov: 51,
    portrait: { position: [5.92, 3.90, -5.8], target: [-2.45, 4.37, -16.30], fov: 64 } },
  apron: [[-1.88,-17.60],[1.26,-17.60],[1.26,-15.27],[-1.88,-15.27]],
};
const stopMinutes = { ferry: 16, market: 26, overlook: 30 };
const budget = 60;
const state = (description, actions, carriage, dial, reach, lift = 0) =>
  ({description,actions,carriage,dial,reach,lift});
function checkRoute(stops) {
  const minutes=stops.reduce((total,stop)=>total+stopMinutes[stop],0);
  const left=budget-minutes;
  const message=left>=0 ? "The route fits. Release it or change the brief."
    : `The route exceeds the limit by ${-left} minutes.`;
  return state(`${minutes} of ${budget} minutes. ${message}`,[
    left>=0 ? ["release","Release the route"] : ["revise","Remove the overlook"],
    ["choose","Change the brief"]], .02, left>=0 ? .15 : 1.19, left>=0 ? .94 : 1);
}
const routes = {
  choose:state("Plan a one-hour photo walk with sample stop times. Which stops should the agent include?",
    [["load-two","Ferry + market"],["load-three","Add the overlook"]],-2.51,-1.13,0),
  "load-two":state("Two stops loaded. The ferry takes 16 minutes and the market takes 26.",
    [["review-two","Check 60-minute limit"]],-2.51,-1.13,.15,.19),
  "load-three":state("Three stops loaded. The overlook adds 30 minutes.",
    [["review-three","Check 60-minute limit"]],-2.51,-1.13,.15,.19),
  "review-two":checkRoute(["ferry","market"]),
  "review-three":checkRoute(["ferry","market","overlook"]),
  revise:state("The revised brief keeps the ferry and market. Run the check again.",
    [["review-two","Check revised route"]],-2.51,-1.13,.30,.19),
  release:state(`You released the two-stop route with ${budget-stopMinutes.ferry-stopMinutes.market} minutes to spare.`,
    [["choose","Try another brief"]],2.04,.15,.47,.14),
};
export function floorRun(stage = "choose") { return routes[stage] || routes.choose; }
export function nextFloorStage(from, to) {
  return floorRun(from).actions.some(([next]) => next === to) ? to : from;
}
export function floorPose(stage, elapsed, active) {
  if(active) return floorRun(stage);
  // At arrival the operator demonstrates one full inspection, holding for a
  // human check before the bogie rolls to its discharge berth.
  const t = elapsed % 19;
  const ramp=(a,b)=>{const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)};
  return {carriage:-2.51+2.53*ramp(2,6)+2.02*ramp(9,13)-4.55*ramp(15,19),
    dial:-1.13+1.28*ramp(3,6)-1.28*ramp(15,18), reach:ramp(5,7)-ramp(10,12),
    lift:.16*(1-ramp(1,3)+ramp(12,14)-ramp(15,18))};
}
