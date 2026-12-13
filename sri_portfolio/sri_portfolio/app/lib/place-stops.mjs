import {loftView} from "./scenery-loft.mjs";
import {quayEdgeView} from "./cinema-quay.mjs";
import {filmRoomView} from "./cinema-film-wing.mjs";
import {studioFronts} from "./foundry-studio-fronts.mjs";
import {hallViews} from "./calibration-hall.mjs";
import {homeDockViews,sharedRideViews,transferQuayViews} from "./shared-improvement-visits.mjs";
import {waterfronts,waterfrontStopList} from "./waterfront-workshops.mjs";
import { coveKayakView, tidalCoveView } from "./tidal-cove.mjs";
import { afterHoursOverview } from "./authored-island-sites.mjs";
import { madeProjects } from "./made-projects.mjs";
import { projectGallerySites } from "./project-town-layout.mjs";
import { courtViews } from "./court-layout.mjs";
import { techViews } from "./tech-plan.mjs";
import { trailView } from "./valley-layout.mjs";
import { campFire } from "./trail-life.mjs";
import { projectorView } from "./entertainment-layout.mjs";
import { ticketView } from "./pier-ticket-site.mjs";
import { sceneryPaintView, sceneryExteriorView } from "./scenery-paint-site.mjs";
import { paperMakerView, wetRoomView } from "./paper-maker-site.mjs";
import { woodlandViews } from "./out-there-fieldworks.mjs";
import { additionalCrew, deckOfficer, foundryWardrobe, residentStop } from "./resident-visits.mjs";
import { surveyLodgeView, surveyPressView } from "./out-there-survey-lodge.mjs";
import { foundryStudies } from "./foundry-improvements.mjs";
import { foundryQuayStops, quaySubjects } from "./foundry-sample-quay.mjs";
import { exchangeView } from "./foundry-project-exchange.mjs";
import { rowingGalleryView, rowingFloatView } from "./after-hours-rowing.mjs";
import { chartView } from "./fieldnotes-chart-view.mjs";
import { pressView } from "./fieldnotes-bindery-site.mjs";
import { fieldnotesBindingView } from "./fieldnotes-binding-view.mjs";
import { fieldnotesCameras, fieldnotesOverview } from "./fieldnotes-layout.mjs";
import { quarterViews } from "./fieldnotes-quarter.mjs";
import { homeArrival, homeHarbor, homePromenade } from "./home-site.mjs";
import { quayStudioView } from "./home-waterfront.mjs";
import { graniteShoreView, ridgeView, nurseLogView, outThereBoardwalk, outThereOverview } from "./out-there-site.mjs";
import { windingHouseView } from "./home-winding.mjs";
import { radarView } from "./home-harbor-radar.mjs";
import { dispatchView } from "./home-dispatch.mjs";
import { photoCounterView } from "./home-photo-window.mjs";
import { eastLandingView, eastTableView } from "./home-east-junction.mjs";
import { sailLoftView } from "./home-sail-loft.mjs";
import { summitEntranceView } from "./home-summit-entrance.mjs";
import { homeCrossingView } from "./home-crossing.mjs";
// Content and camera positions share the same coordinates as the visible objects.
export const placeStops = {
  studio: [
    ...Object.entries(homeDockViews).map(([id,view])=>({id,...view,compact:true,promoted:false})),
    ...Object.entries(sharedRideViews).map(([id,view])=>({id,label:view.label,compact:true,promoted:false})),
    {id:"ferry-deck", label:"Passenger ferry", compact:true, promoted:false},
    { id: "dispatch", label: "Pier dispatch", ...dispatchView, promoted: false, compact: true },
    { id: "radar", label: "The harbor radar", ...radarView, promoted: false, compact: true },
    { id: "pilot-launch", label: "Aboard the harbor launch", promoted: false, compact: true },
    { id: "winding-house", label: "The winding house", ...windingHouseView, promoted: false, compact: true },
    { id: "overview", label: "Home overview", ...homeArrival },
    { id: "quay-studio", label: "Quay studio", ...quayStudioView, promoted: false, compact: true },
    { id: "print-window", label: "The print window", ...photoCounterView, compact: true },
    { id: "cable-car", label: "Cable car window", compact: true },
    { id: "east-landing", label: "East Junction", ...eastLandingView, compact: true },
    { id: "east-junction", label: "The turning table", ...eastTableView, promoted: false, compact: true },
    { id: "sail-loft", label: "The sail loft", ...sailLoftView, promoted: false, compact: true },
    { id: "summit-door", label: "The summit entrance", ...summitEntranceView, promoted: false, compact: true },
    {
      id: "promenade",
      label: "Life in San Francisco",
      ...homePromenade,
      content: "about",
      prompt: "Meet Sri",
    },
    {
      id: "harbor",
      label: "The harbor",
      ...homeHarbor,
      hint: "A sheltered landing for the boats crossing the bay.",
      scenic: true,
    },
    {
      id: "viaduct",
      label: "The harbor bridge",
      ...homeCrossingView,
      hint: "At deck level on the crossing from Home to After Hours.",
    },
    {
      id: "desk",
      label: "The desk",
      position: [1.55, 2.75, 1.65],
      portrait: {
        position: [1.6, 2.8, 2.5],
        target: [-0.4, 1.13, -1],
        fov: 64,
      },
      target: [-0.5, 1.15, -1.1],
      content: "journey",
      prompt: "Building at Offseason",
      hint: "AI agents, context systems, and the harnesses around them.",
    },
    {
      id: "bookshelf",
      label: "Currently reading",
      position: [-2.2, 1.8, 0.25],
      target: [-1.45, 1, -0.65],
      portrait: {
        position: [-2.05, 2.1, 0.65],
        target: [-1.43, 1, -0.65],
        fov: 53,
      },
      content: "about",
      prompt: "Meet the person behind the projects",
      hint: "Steve Jobs, by Walter Isaacson. Currently on my desk.",
    },
    {
      id: "walk",
      label: "Follow the wanderer",
      content: "about",
      prompt: "The life around the work",
      hint: "Following your little wanderer, between home and play. Choose another view to leave the path.",
    },
  ],
  projects: [
    ...Object.entries(transferQuayViews).map(([id,view])=>({id,...view,compact:true,promoted:false})),
    {id:"prototype-bench",label:"The watershed model",promoted:false,compact:true},
    {id:"hall-shore",label:"The hall on the quay",promoted:false,compact:true},
    { id: "technician", label: "Camera technician", promoted: false, compact: true },
    { id: "aether-window", label: "Aether shop window", promoted: false, compact: true },
    { id: "aether-monitor", label: "Aether studio monitor", promoted: false, compact: true },
    {
      id: "bay",
      label: "The red span",
      hint: "Across the water from the Foundry to After Hours.",
    },
    {
      id: "workbench",
      label: "The workbench",
      position: [-6.6, 2.85, 14.9],
      target: [-7, 1.7, 10],
      portrait: { position: [-6.6, 3.1, 17], target: [-7, 1.4, 10] },
      content: "work",
      collection: "workbench",
      prompt: "The ideas between the bigger builds",
      hint: "Open a notebook, or explore the full workbench.",
    },
    {
      id: "mobile",
      label: "iPhone studio",
      position: [-8.5, 3.05, -4.4],
      portrait: {
        position: [-8.5, 3.9, -1.8],
        target: [-8.5, 1.75, -10.5],
        fov: 84,
      },
      target: [
        projectGallerySites.mobile.position[0],
        1.8,
        projectGallerySites.mobile.position[2],
      ],
      content: "work",
      collection: "mobile",
      prompt: "A few things made for your pocket",
      hint: "Aatram, SimSim, and learning to build for iPhone.",
    },
    {
      id: "hackathons",
      label: "Hackathon hall",
      position: [11.2, 3.45, -1.5],
      target: [
        projectGallerySites.hackathons.position[0],
        1.5,
        projectGallerySites.hackathons.position[2],
      ],
      content: "work",
      collection: "hackathons",
      prompt: "The ideas we built in a weekend",
      hint: "Devils Invent, three times. AZ Spark. Voxel51. Made with a team.",
    },
    ...techViews,
    {
      id: "aether",
      label: "Aether",
      position: [-4.8, 2.2, 1.4],
      target: [-5, 1.9, -2.48],
      portrait: {
        position: [-4.9, 2.35, 1.4],
        target: [-5, 1.2, -2.48],
        fov: 78,
      },
      project: "aether",
      prompt: "The story behind Aether",
      hint: "One question can lead to more than one good idea.",
    },
    ...Object.values(studioFronts),
    ...Object.values(quaySubjects).map(s=>({...s,promoted:false,compact:true})),
    ...foundryStudies.map(s=>({id:s.id,label:s.label,...s.view,promoted:false,compact:true})),
    ...[["sample-quay","The sampling quay"],["optics-counter","Optics bench"],["optics-seated","Optics bench"],["sample-launch","Specimen berth"]].map(([id,label]) => ({id,label,...foundryQuayStops[id],promoted:false,compact:true})),
    ...Object.entries(hallViews).map(([id,view])=>({id,...view,hint: id==="gauge-room"?"Length standards are checked at the receiving counter before they reach the optical bench.":id==="bridge-bearing"?"The pointer moves with the deck. The scale stays fixed to the quay.":id==="water-landing"?"The steps descend from the instrument hall to the waterline.":id==="calibration-bench"?"Set the brass index to the fixed mark above the lens.":id==="calibration-glaze"?"Fine cracks in the ivory glaze follow the curved ceramic panels.":"The gauge room checks length. The optical bench checks alignment.",promoted:false,compact:true})),
    residentStop("meet-calibrator"),
    { id: "signal-yard", label: "The project exchange", ...exchangeView, promoted: false, compact: true },
    { id: "run-floor", label: "The run floor", compact: true },
    { id: "foundry-overlook", label: "Campus overview", scenic: true },
    {
      id: "agentex-entrance",
      label: "Agentex entrance",
      scenic: true,
      hint: "Step into the studio to try the résumé review walkthrough.",
    },
    {
      id: "agentex",
      label: "Agentex",
      position: [0.2, 2.2, -1.2],
      target: [0, 1.9, -5.08],
      portrait: {
        position: [0.1, 2.35, -1.2],
        target: [0, 1.2, -5.08],
        fov: 78,
      },
      project: "agentex",
      prompt: "A resume that stays true to you",
      hint: "Try the choices on the display. Your facts stay yours.",
    },
    {
      id: "gitcue",
      label: "GitCue",
      position: [5.7, 2.2, 1.4],
      target: [5.5, 1.9, -2.48],
      portrait: {
        position: [5.6, 2.35, 1.4],
        target: [5.5, 1.2, -2.48],
        fov: 78,
      },
      project: "gitcue",
      prompt: "The story behind GitCue",
      hint: "Small tools that make room for the work itself.",
    },
    {
      id: "mesa",
      label: "Mesa",
      position: [-5.8, 2.2, 7],
      target: [-6, 1.9, 3.23],
      portrait: { position: [-5.9, 2.35, 7], target: [-6, 1.2, 3.23], fov: 78 },
      project: "mesa",
      prompt: "Local history, made explorable",
      hint: "Turn a page. Follow the museum experience from room to kiosk.",
    },
    {
      id: "csdna",
      label: "csDNA",
      position: [6.2, 2.2, 7],
      target: [6, 1.9, 3.12],
      portrait: { position: [6.1, 2.35, 7], target: [6, 1.2, 3.12], fov: 78 },
      project: "csdna",
      prompt: "Making microscopy easier to work with",
      hint: "Follow the points, then take a closer look at the groups.",
    },
    {
      id: "soda",
      label: "SoDA",
      position: [0.2, 2.2, 3.9],
      target: [0, 1.9, 7.78],
      portrait: { position: [0.1, 2.35, 3.9], target: [0, 1.2, 7.78], fov: 78 },
      project: "soda",
      prompt: "Building with a student community",
      hint: "Good tools make it easier for the next person to join in.",
    },
  ],
  entertainment: [
    { id: "scenery-shop", label: "Scenic print shop", ...sceneryExteriorView, compact: true, promoted: false },
    { id: "scenery-press", label: "The print bench", ...sceneryPaintView, compact: true, promoted: false },
    {
      id: "listening",
      compact: true,
      label: "Listening room",
      position: [1.8, 2.5, 4.7],
      target: [-2.3, 1.45, -1.8],
      portrait: {
        position: [-1.05, 3.35, 5.45],
        target: [-2.05, 1.85, -2.55],
        fov: 71,
      },
      content: "music",
      collection: "music",
      prompt: "Put a record on",
      hint: "My own track, v4. Made while trying music production.",
    },
    {
      id: "record-archive", label: "The record archive", compact: true, promoted: false,
      position: [-.15,6.09,2.94], target: [-2.15,5.62,-.95], fov: 53,
      portrait: {position:[-1.25,6.09,2.49],target:[-1.96,5.62,-1.00],fov:63},
      content: "music", collection: "music",
    },
    {
      id: "cinema",
      label: "Comfort cinema",
      position: [14.0, 1.83, 13.35],
      target: [8.95, 4.05, -2.40], fov: 49,
      portrait: { position: [14.0, 1.83, 14.75], target: [9.48, 5.25, -2.25], fov: 76 },
      content: "music",
      collection: "shows",
      prompt: "My comfort shows",
      hint: "No spoilers. I’ve probably seen this one before.",
    },
    { id:"winding-room", label:"Film winding room", ...filmRoomView, compact:true, promoted:false },
    { id: "projector", label: "Projection booth", ...projectorView },
    { id: "ticket-cart", label: "The ticket booth", ...ticketView, promoted: false, compact: true },
    { id: "rowing-gallery", label: "Rowing club", ...rowingGalleryView },
    { id: "rowing-float", label: "The practice skiff", ...rowingFloatView },
  ],
  court: [
    {id:"scenery-loft",label:"The scenery loft",...loftView,compact:true,promoted:false},
    {id:"quay-edge",label:"The mooring rail",...quayEdgeView,compact:true,promoted:false},
    { id: "cove-kayak", label: "The moored kayak", ...coveKayakView, hint: "The bow line holds the kayak as the swell passes beneath it.", compact: true, promoted: false },
    { id: "tidal-cove", label: "The kayak beach", ...tidalCoveView, hint: "The sand darkens at the edge of the tide.", compact: true, promoted: false },
    { id: "pier-overlook", label: "Island overview", scenic: true, ...afterHoursOverview },
    {
      id: "volleyball",
      label: "Volleyball",
      ...courtViews.volleyball,
      content: "about",
      prompt: "The 5–9 side of my life",
      hint: "A serve, a return, one more rally. Tap a player or use the serve button.",
    },
    {
      id: "courtside",
      label: "Courtside seats",
      position: [-19.7, 1.72, 1.2],
      target: [-12.5, 1.35, -8.65],
      fov: 45,
      portrait: {
        position: [-19.7, 1.72, 2.5],
        target: [-11.5, 1.35, -8.1],
        fov: 77,
      },
    },
    {
      id: "badminton",
      label: "Badminton",
      ...courtViews.badminton,
      content: "about",
      prompt: "Always up for a game",
    },
    {
      id: "basketball",
      label: "Basketball",
      ...courtViews.basketball,
      content: "about",
      prompt: "A few ways I like to move",
      hint: "Dribble, gather, release. Tap a player to take the next shot.",
    },
  ],
  trail: [
    ...Object.entries(woodlandViews).map(([id,view])=>({id,...view,compact:true,promoted:false})),
    residentStop("meet-ranger"),
    { id: "survey-lodge", label: "Survey lodge", ...surveyLodgeView, compact: true, promoted: false },
    { id: "fern-press", label: "The fern press", ...surveyPressView, compact: true, promoted: false },
    {id:"granite-ridge",label:"The upper switchback",...ridgeView,promoted:false,compact:true},
    {id:"granite-shore",label:"Tide shelves",...graniteShoreView,promoted:false,compact:true},
    {
      id: "boardwalk",
      label: "The timber boardwalk",
      ...outThereBoardwalk,
      hint: "The shore path forks toward the Foundry and Fieldnotes.",
    },
    {
      id: "trailhead",
      label: "At the trailhead",
      // Beside the trail, not on it, so hikers pass the lens instead of
      // walking into it.
      position: [3.5, 1.7, 5.4],
      target: [2.4, 1.03, 1.25],
      portrait: { position: [3.6, 1.8, 6.2], target: [2.4, 0.95, 1.25] },
      content: "about",
      prompt: "Life beyond the screen",
      hint: "Badminton, dance, hiking, new cities. A few other sides of me.",
    },
    {
      id: "lake",
      label: "By the water",
      position: [-3, 2.3, 5],
      target: [-8, 0, -3],
      content: "notes",
      prompt: "Places I want to go",
    },
    {
      id: "camp",
      label: "Round the fire",
      position: [campFire.x - 4.6, 3, campFire.z + 4.2],
      target: [campFire.x, 0.6, campFire.z],
      portrait: {
        position: [campFire.x - 3.4, 2.6, campFire.z + 4.8],
        target: [campFire.x + 0.4, 0.5, campFire.z],
        fov: 70,
      },
      content: "about",
      prompt: "About Sri",
      hint: "More about life outside work.",
    },
    {
      id: "overlook",
      label: "The overlook",
      ...trailView().overlook,
      content: "notes",
      prompt: "Read the outdoor journal",
      compact: true,
      hint: "The bay from above, or the falls from the lakeshore.",
    },
    { id: "nurse-log", label: "The nurse log", ...nurseLogView, promoted: false, compact: true,
      hint: "A new conifer has taken root in the split redwood." },
    { id: "island-overview", label: "Island overview", ...outThereOverview },
    { id: "field-camera", label: "The field camera", compact: true },
    { id: "plate-wide", label: "The field camera plate", promoted: false, compact: true },
    { id: "plate-detail", label: "The waterfall plate", promoted: false, compact: true },
    { id: "photo-wide", label: "At the lakeshore", promoted: false, compact: true, hint: "The water, the tree line and the lookout." },
    { id: "photo-detail", label: "Water over stone", promoted: false, compact: true, hint: "Follow the water down the rock face." },
  ],
  future: [
    residentStop("meet-papermaker"),
    { id:"wet-room", label:"The wet room", ...wetRoomView, compact:true, promoted:false },
    { id: "paper-mill", label: "Paper studio", ...paperMakerView, compact: true, promoted: false },
    { id: "garden-overview", label: "Garden overview", ...fieldnotesOverview, compact: true },
    {
      id: "socials",
      label: "Around the internet",
      ...fieldnotesCameras.socials,
      content: "socials",
      prompt: "Socials & public work",
      hint: "GitHub for the code. LinkedIn for the conversations.",
    },
    {
      id: "writing",
      label: "The writing studio",
      ...fieldnotesCameras.writing,
      content: "writing",
      prompt: "Read Fieldnotes",
      hint: "Notes on AI engineering, agents, and the work around models.",
    },
    {
      id: "binding",
      label: "The binding table",
      ...fieldnotesBindingView,
      promoted: false,
      compact: true,
    },
    { id: "field-album", label: "The field album", ...fieldnotesBindingView, promoted: false, compact: true },
    { id: "book-press", label: "The bindery press", ...pressView, compact: true,
      hint: "Follow the binder’s hand as the screw presses a book between two oak boards." },
    { id: "chart", label: "The harbor chart", ...chartView, promoted: false, compact: true },
    // The kiosk is an alternate object interaction for the same writing page.
    // Keep its camera address, but promote a single writing destination.
    ...quarterViews.map((view) =>
      view.id === "newsstand" ? { ...view, promoted: false } : view,
    ),
    {
      id: "collaborate",
      label: "Pull up a chair",
      ...fieldnotesCameras.collaborate,
      content: "contact",
      prompt: "Let’s make something",
      hint: "A conversation is a good place to start.",
    },
  ],
};

for (const person of [...additionalCrew,deckOfficer,...foundryWardrobe.filter(worker=>worker.id!=="meet-calibrator")]) placeStops[person.world].push(residentStop(person.id));
for (const site of waterfronts) placeStops[site.region].push(...waterfrontStopList(site));

// Public navigation promotes authored portfolio subjects. Scenic and alternate
// object camera IDs remain available to saved addresses and explicit commands.
export function visiblePlaceStops(biome) {
  const stops = (placeStops[biome] || [])
    .filter((stop) => !stop.scenic && stop.promoted !== false)
    .map((stop) => {
      const identity = biome === "projects" && madeProjects[stop.project];
      return identity ? { ...stop, label: identity.label, purpose: identity.purpose } : stop;
    });
  return biome === "projects"
    ? [...stops.filter((stop) => stop.project), ...stops.filter((stop) => !stop.project)]
    : stops;
}

export function visiblePlaceStopGroups(biome) {
  const stops = visiblePlaceStops(biome);
  const arrivalViews = {
    studio: { ids: ["overview","print-window","cable-car"], more: "More Home views" },
    trail: { ids: ["boardwalk","lake","overlook"], more: "More trail views" },
    entertainment: { ids: ["listening","cinema"], more: "More pier views" },
  }[biome];
  if (arrivalViews) return [
    { label:null, stops:stops.filter(s=>arrivalViews.ids.includes(s.id)) },
    { label:arrivalViews.more, disclosure:true, stops:stops.filter(s=>!arrivalViews.ids.includes(s.id)) },
  ];
  return biome === "projects"
    ? [
        { label: "Selected projects", stops: stops.filter((stop) => stop.project) },
        { label: "Collections & tools", stops: stops.filter((stop) => !stop.project) },
      ]
    : [{ label: null, stops }];
}
