# Four waterfronts

December 13, 2026 · Design and verification specification

## What the visitor gets

The opening is Sri’s desk in San Francisco. Scroll follows the work, music and writing in that order. Explore puts a visitor on an approach to the same buildings in a continuous navigable world. The introduction draws the signature and bridge while the scene loads. The former Home, Build, Play and Write sequence returns in a shorter loop that ends when the scene is ready. The illustrated chapter index shares scroll position with the camera. The first chapter, website links and accessible reading routes are available independently of the graphics. A visitor never has to unlock a room to read about Sri.

| Path | Behavior |
| --- | --- |
| / and /#home | Illustrated waterfront route, moving bay view, four chapter links. Continue beyond Fieldnotes for the work catalog. |
| /#foundry · /#after-hours · /#fieldnotes | Direct chapter targets. The corresponding Explore link starts on that waterfront. |
| /#work · /#projects | Select files to change a sample GitCue draft. Open the 3D lab or video walkthrough, filter by applied skill and search the seven collections. |
| /explore | Camera-relative walking, local notes, footbridges and a destination dock. |
| /explore?tour=1 | Start the guided walk. The query flag is consumed on arrival to avoid replay on refresh. |
| /explore?place=foundry&camera=desk&stop=workshop | Go straight to the GitCue harness demonstration. |
| /explore?camera=world | Rotatable overview with four projected destinations. Return to walk preserves the current location. |
| /explore?place=foundry&camera=desk&stop=systems | Visit a particular object. The URL parser restricts stop IDs to the current neighborhood. |
| /story · /resume · /rooms/work · /rooms/writing | Direct reading without a 3D dependency. Website also leads to Index, Search, GitHub, Skills, About, Journey, After hours, Social posts and Contact. |

## World plan

North is toward negative Z. The Golden Gate spans the western channel beyond the two western neighborhoods. The main walking circuit is Home → Foundry → After hours → Fieldnotes → Home, also traversable in reverse. Every neighborhood has a front promenade with an outside wing beyond its main entrance. The four bridges have continuous decks and railings. The signs and architecture orient visitors approaching at walking height. The peninsulas meet the wooded mainland. The skyline, coastal road, distant houses, boats and Golden Gate are scenery beyond the walking network. Walkable space ends at the railings and planted edges.

| Neighborhood and coordinates in metres | Arrival and adjacent places | Interactions |
| --- | --- | --- |
| Home (0, 0) | Curved timber and glass studio, sliding entrance, coffee counter, two private house exteriors, a gallery and a bay overlook | Studio desk cycles projects, skills and source. Coffee leads to hobbies and contact. Experience and College present the six career and education records. Photos uses the original student-event image. The binoculars frame the San Francisco skyline and offer a contact link. |
| Foundry (−76, −26) | Sawtooth workshop with project bench, two labs and an agent garden | Six project summaries. Systems lab changes the monitor diagram, tools and repository for Aether, Agentex and GitCue. The harness lab follows a proposed GitCue commit through a five-step review. The garden explains context, tool access and evaluation. |
| After hours (−76, 40) | Listening pavilion, cinema, piano stage and listening grove | Record player and stage offer Sri’s v4 with explicit playback. The cinema changes its screen for five shows. The actual clips stay on their official channels. |
| Fieldnotes (0, 60) | Green reading room, bindery, open lookout and reading grove | Published engineering post, four excerpts from How I Power Up My Day, and a telescope with Golden Gate and inner bay views. |

There are 18 inspectable stops, including the four original desks. The two residential facades are private by design. Work exposes 28 projects, five applied skill groups and 23 curated repository links. The October 2025 excerpts and public LinkedIn article are distinct. No X profile was confirmed. Unpublished writing, unreviewed photos, private projects and credentials are outside this release.

## A visitor’s first walk

Take the guided tour from Home or start it from Explore. The studio desk introduces the work. Visit Systems lab, Harness lab and Agent garden, then the record player and cinema, then the reading desk, reading grove and telescope. Finish at the bay overlook. The final action looks toward the city and offers direct contact. Visitors can stay to explore, or read the full portfolio without walking back.

The controller plans over a 25 cm grid of surveyed floors, beds, walls and rails. It tests diagonal clearance and shortens the route only along clear segments. The same character and Rapier motor handle guided and manual movement. Floor chevrons point ahead. The guide shows the remaining route length. Skip walk or E advances to the exhibit. Stop walking, Escape or manual movement leaves the route. Resume tour replans from the new location. At a stop, Next starts the following walk. The numbered Tour menu lets the visitor choose any of the ten stops. Closing the tour restores the local sequence. Optional stops remain available from free exploration.

In the harness lab the monitor and notes advance together. The sample proposes a change to search and ranking, then shows an edit that trims whitespace in a query. Visitors evaluate the evidence before human review. Both possible answers give feedback. The demo is illustrative and deterministic. It executes no Git command, network request to a model, or real commit.

### Tour map and guide

Tour map opens before departure. A visitor can choose any of ten numbered stops using the chart or its keyboard list. Both update a single selection and readout. The map uses equal horizontal and vertical scale, surveyed walking surfaces, wing boundaries, planted beds and stand coordinates. Leader lines separate crowded labels. The route starts at the current stand or the walker’s actual position, including mid-bridge. Distance uses the walking controller’s 0.225 m waypoint tolerance and rounds up to metres. Open goes straight to the inspection camera. Walk follows the route. The checkmarks count distinct stops visited in this Explore session.

Guided walking keeps the camera above one shoulder and the path visible ahead. The guide renders the centre line, directional marks, turns and arrival rings as one dynamic mesh. Free movement cancels guidance. Opening a map or website pauses the walk. Resume tour prioritizes an interrupted leg even if the visitor has inspected another stop. The tour query continues to support direct departure.

The note’s row of marks represents nearby stops in Walk and the contents of the current exhibit in close view. Hover or drag to preview a title. Release inside the row to select it. An outside release cancels. Keyboard users can move with the arrow keys or Home and End. At close range selection changes the screen and text together. In Walk, Enter confirms the focused stop. Each district has its own face, ink and marker shape. Reduced motion skips the heading animation and moving light.

## Movement and interaction

- WASD or arrows move, Shift runs, dragging looks around, and the wheel, pinch or + and − keys adjust the lens. A second pointer on the scene cancels tap selection. The walking stick remains independent of the camera. V toggles first person while walking. Close views support full yaw and R recenters the camera. Touch uses the stick plus a drag on the scene. A floor tap sets a local destination. Rapier constrains displacement, so tapping behind a solid object does not plan a detour.
- The guide tracks the nearest stand in local coordinates. Metres indicate straight-line separation. The guide changes to Nearby within rounding distance of the stand. The arrows let a visitor jump to the preceding or following stop without walking. E or the object action enters the close view. There, E or the side arrows change the item. Walk or Escape returns to the stand.
- The top-right Website disclosure offers Preview, Live, Open page and a route to the exhibit. Escape dismisses the innermost interaction. P pauses or resumes. The slash shortcut opens search. Audio starts on request. A foreground track yields to a different media owner and pauses on exit.
- The signature, changing chapter typography, moving dock highlight and island-specific lettering follow reduced-motion settings. Scroll uses desk, doorway, crane and crossing positions, reversing along the same path. The close-up camera reserves the side on desktop and the lower portion of a phone for notes.

## Choosing a destination

Choose Places or press M to search all 18 stops. Each neighborhood lists its public stops. The counter records inspections during this visit. The same exhibit titles power search and the notes, so a search for Human review lands on the fifth lab step. Try Golden Gate, Biodesign, GitCue or a show title. Enter opens a single match. Walk uses the surveyed paths from the current position and preserves the selected entry on arrival or Skip walk. Open takes the camera directly there.

Exterior signs attach to entrance coordinates and interior lights point at exhibits. Nearby objects open on selection. Distant tags start a walk. The driver culls marks behind the viewer and suppresses collisions with the controls, notes and other labels. Wall visibility uses room bounds. It can be approximate at grazing angles. The map and the menu remain available independently of a tag.

On the framed Experience and College prints, select any of the three rows. The note, colored selection and line drawing update together. The five physical controls at the Harness lab select individual steps. The note arrows also work from the keyboard. The displays reuse their canvas textures and only redraw when the selected item or stop changes.

The Website menu groups professional pages first, followed by personal pages. It defaults to the current topic, including the selected studio screen and the cinema’s second collection. Each of eleven previews uses a local capture of the reading page. Selecting Live or the thumbnail opens only that same-origin document inside the disclosure, with its own filters, scroll and media. Escape from Live returns to Preview. Closing returns keyboard focus to the opening control. Open page is the direct URL. The résumé, story and work catalogue remain direct links. Explore also offers a walk using the same stop as the room’s return link. Scroll and standalone pages link to that destination in Explore.

Project cards in-world provide Read here, which opens the matching project anchor in the work library, and Full page, which opens its independent project route. Closing the in-place reading leaves the outer URL, camera, item and tour progress intact.

The directory at /rooms links ten rooms, with a second collection at /rooms/music?collection=shows. Opening Explore from that collection returns to the cinema. The directory and room header share a name for each title so browsers supporting document transitions can animate between them. The full story, résumé and work catalogue remain independent routes. Reduced motion skips the shared transition.

## Character and street

The rig blends Idle, Walk, Jog and Run. Speed selects the mix and distance advances the shared phase using the interpolated stride length. This keeps the lead foot consistent while accelerating, braking and turning. The head has rolled eyelids, inset brown irises with catchlights, a shaped nose and lips, ears, swept hair, cheek tint and a soft stubble map. The Blink morph sweeps both lids over stationary pupils. An irregular cadence decouples it from the footfall loops. Pausing freezes the animation, and reduced motion keeps both eyes open. The mustard jacket and backpack keep the character easy to follow against dark glass.

The first café view frames the promenade. The following views move closer to the counter. The residences include recessed doors, numbers, balconies, interior silhouettes, timber screens and sheltered approaches. The skyline uses separate crowns and window patterns. Check these from the boardwalk and the overlook. Only the public venues are stops.

### Viewing the character

After leaving a desk, step backward with S to turn toward the camera. Wheel in or press + several times. Only an intentional zoom below the former walking range lifts the target to about 1.62 m and narrows the lens. A wall can retract the camera independently. R returns to the normal field of view. Close-up labels account for the projected head and shoulders, measured notes, dock, tour and controls. If there is no safe placement the label recedes. Inspect, E and Places remain usable.

## Coastal landscape and interiors

- The cypress and oak canopies have separate six-cell botanical textures on curved sprays. Bark follows each trunk. Sedge tapers at the tips and the hills use eight conifer silhouettes, broken ridges and rock mapping around the bay. The high edge of each UV row anchors the branch. Only the loose tips bend with the wind that drives the water. Both share the pausable world clock. Distant mountains and city buildings remain scenery.
- The three districts beyond Home each have a main interior and two secondary rooms. Four point lights serve the current neighborhood. As the visitor crosses to its side rooms, fade these lights down at the threshold and back up under real fixtures. Read the local coordinates from quarterLights in tide-quarters.mjs in both Blender and the renderer. Do not add four independent permanent lights per building.
- Foundry couples an agent workflow console to project and skill displays. The Systems bench has a carrier, cabled screens, exposed board and protective plate. Match the Harness lab indicators to the five physical switches. The demonstration is illustrative. Check all five positions from the saved lens and ensure the labels are visible at night.
- After hours pairs a record player, amplifier and LP rack with a cinema and recital space. Check that the paired seats face the screen and leave the illuminated aisle clear. The piano has 52 naturals, 36 accidentals, a fitted music rest, strings, soundboard, pedals and a stool. The keys sit at 776 mm and the bench at 426 mm. Confirm both against the exported mesh.
- Fieldnotes has a journal, camera and reading display, a working area with a book press and bound folios, and a three-legged viewing scope. Two low shielded lanterns flank the scope. Check the eyepiece, the Golden Gate and bay views in order. Keep both tower tops clear and near foliage out of the viewing axis.
- Rebuild secondary interiors with tide_quarters.py after changing the shared finishes in tide_places.py. The joinery and bindery helpers share the same asset coordinates. Floor triangulation samples actual legs, bases and cabinet edges for local occlusion. The Home floor retains the grain map under a broader wax highlight.

## Geometry, rendering and cost

The application uses Next.js, React Three Fiber, Three.js, Meshopt GLBs and Rapier. Blender sources are under scripts/blender/tide_*.py in the application. The 12 public/tide models total 21,062,468 bytes before HTTP compression. This figure excludes JavaScript, the HDR environment, floor textures, fonts and optional media. The scene loads all four neighborhoods together. The nine revised models add 2,233,552 bytes compared with the preceding release. The walker is 708,484 bytes, including its facial morph. The new plant meshes keep the same number of material batches. A distance threshold keeps walking shadows centered on the current area without redrawing the map every step. Texture filtering is capped on smaller screens. No concept image is used as the navigable world.

tide-survey.mjs defines the transforms. tide-plan.mjs supplies 3.8 m bridge geometry, 50 × 5.5 m terraces, cuts, rails and collision boxes. Each main plan is 24 × 16 m, and the adjacent wing is 23 × 16 m. Four garden extensions of 18 × 21.5 m each add a combined 1,548 square metres including planted areas. Eight additional trees ring the reading room. tide-stops.mjs combines the camera, stand and inspection records used by the driver and guide. The visual geometry and physics share a metre scale with Y up and the water datum at −5 m.

The live San Francisco clock supplies the solar direction. View & sound offers lighting and weather previews. A procedural sky, fog, wind and rain respond to conditions. Swell and an accelerated tide feed the ocean surface, moored boats and passing hydrofoil. These effects are visual simulations. The studio doors follow the visitor. The glazing shader combines direct and environment light with an angle-dependent reflection tinted by sky, sea, fog and rain. It uses transparency and a Fresnel approximation instead of real-time ray tracing. The renderer uses environment lighting, local accents, shadow maps, wet wood reflections, ambient occlusion, bloom and tone mapping. It adapts pixel ratio to the render budget. The 3D performance disclosure reports a recent sample of frames, draws, triangles and pixel ratio.

## Release checks

1. Install from the lockfile in an isolated copy of the release tree. Run npm run check, npm test and npm run build from sri_portfolio/sri_portfolio.
2. Inspect decoded assets for footprints, glass and doorway clearances, seating, support, mounted screens, lighting, roof coverage and vessel clearances. Sample every rendered paving triangle and both edges of each bend. Walk each bridge both ways in three lanes. Check all stands and entrance paths in Rapier, including all 90 directed trips between distinct itinerary stops. Check open and closed eyelids against both pupils, validate the 12 fixture centres on the exported diffusers, and check that the piano bench and keys are at seated height. Run the separate 18-stop Places circuit with real Rapier and check the visible tags at both viewport sizes.
3. In the Codex browser, inspect Scroll, Explore, close and return on desktop and phone viewports. Check tour departure, detours, itinerary selection, evaluation, final skyline framing, the mobile menu, map labels, doorways, camera transitions, WASD, pointer and stick, pause/resume, note changes, project links, audio controls, deep links and focus restoration.
4. Verify the connected Vercel preview before advancing main. On production, check the custom domain, Explore, writing, story, résumé, preview metadata, sitemap, social card and an unknown route.
5. Record misses independently from automated results. A browser viewport cannot establish physical-phone performance, older-M1 performance, exact concept fidelity, or accessibility with every assistive technology. Finer stone, foliage and furniture detail remain art targets. The earlier specialist simulations have their own visual styles.

## Listening to the waterfront

A visitor can read the work without playing audio. Home leads with Sri’s role at Offseason, then offers Aether and the tour. Foundry links the GitCue example to its five-step illustrative review. The lab never writes to a repository. The illustrated chapter links should settle on their intended chapter even if the viewport changes during an animated jump. Direct manual input takes priority.

### Score and space

| Place | Music | Local sound and interaction |
| --- | --- | --- |
| Home | World Thread | Pencil strokes at the desk, steam and porcelain at the café, prints and a shutter in the gallery, rigging at the overlook |
| Foundry | Workbench | Key switches and releases at the project bench, systems lab and GitCue console, leaves in the agent garden |
| After hours | Somewhere Soft | Stylus, vinyl surface, felt piano and a sheltered grove. The close cinema lens switches to Blue Hour and the projector |
| Fieldnotes | Paper Light | Turning pages, binding paper, leaves, and the sound of a line tapping a mast at the lookout |
| Map and crossings | Shoreline for the map | Swash and wind carry over crossings. District scores change at district transitions |

Use the visitor’s standing point in Explore, including the real walking route on a guided trip. Use the lens for Scroll and the café establishing shot. Use the actual camera heading for stereo direction. The exterior filter closes from 15.8 kHz to about 1.1 kHz with shelter. Shoreline level follows the bank, weather and a pair of slow swells. Walk contacts follow gait phase on timber, stone and gravel. Keep wet impacts outside. Garden bird calls rest at night and in storms.

### Listening controls and limits

- Start quiet on a new visit. Carry a deliberate sound choice between Scroll and Explore in the same tab where the browser permits. A saved mute wins. Keep the existing master and independent channel levels. Full mix, Ambience and Music only affect the channels without touching the master.
- The sound panel identifies a place and offers a local sample with the score briefly dipped. The View & weather tab keeps the light, weather, pause, movement help and sampled rendering cost accessible.
- An explicit pause, background tab or open website menu silences the waterfront. Embedded pages must wait for an explicit play action. A featured recording takes priority over score and ambient events.
- Reuse the six existing tracks, weather beds, one streaming element and one noise buffer. Three filtered loops and at most five short voices per local event share the engine’s lifecycle. No per-exhibit media downloads. Frame updates smooth gains at about 11 Hz. Wait for a stable source before scheduling sparse accents. Do not replay missed events.
- Check all 18 listener positions, changes of heading, both sides of doors, the bridges, a camera transition, level isolation, score changes and graph cleanup. In the browser compare audible playback, pause, resume and the live reader. Also test a phone-sized mixer, the keyboard, context restoration and the project links.

## The engineering story and a walk through the exhibits · December 2026

### Reading the portfolio

- Keep Scroll, Explore and the text route at `/story` independently reachable. Use one San Francisco clock. In Scroll let the skyline, bridge drawing and word sequence finish even when the world is ready early. Keep Skip intro and reduced motion. Let scene readiness and the completion of the animation determine when the curtain lifts.
- Home introduces harness engineering at Offseason, Aether and the guided walk. On the next spread the reader can see the exact GitCue diff, question the ranking claim, and enter the lab. After hours and Fieldnotes lead to the personal work and writing. Each chapter has its own heading, paper, scene, route drawing and selectable destinations.
- Keep GitHub, LinkedIn, X and email in the desktop header. Group them under Website on compact screens. Keep the full Website directory available outside every exhibit. The three local shortcuts under the header change with the district. At Fieldnotes they open Writing, Social posts and Contact. Each offers Preview, Live and the full page. Switching to a page must leave the current world position intact until a visitor chooses to travel.
- Work opens on projects with Aether and GitCue first. Keep the project, skills and GitHub tabs, search, collection filters and résumé. Put the project timeline and the site history above the results. Use repository and event milestones for dates. Distinguish an early personal experiment from a later contribution to another project. Avoid claims about launching ahead of other products without evidence.
- `/rooms/work#foundry-timeline` connects hackathons, Song Rec and Amano, Agentex, Aether and Zsh, GitCue, Software Factory and the Handy contribution. `/rooms/work#portfolio-history` presents three actual retained views with repository links. The archive represents selected snapshots, not every release.

### Walking, listening and watching

- A ground tap chooses a walkable route in the same survey as the guide. Reuse the grid search buffers. Ease off at bends, look into turns, widen the lens on a sprint and respect manual look. A direct move or Stop walking cancels the route. Escape first cancels a tap walk without leaving Explore. Keep the trail visible during a walk, with a static treatment for reduced motion.
- Test label placement against the avatar, header, local websites, notes and dock. Keep the phone walking card compact. The Harness lab display should pose a question while the visitor approaches, then show the selected evidence and stage when inspected. The visitor should be able to identify what the staged diff actually does. This is an illustrative trace with a human decision. No repository actions run in the demo.
- In Agent Garden the three projected controls map to the lamp columns. Selecting Context, Tools or Review changes the same narrative as the page controls. Camera projection uses the survey pose, with bounded positions on small screens.
- In the cinema, use the surveyed display corners to size a browser player in the scene. Use a larger target for phone transport controls. Keep the original YouTube link available. Do not load the player on approach. On request, give it audio focus and suspend the room mix. Switching items, pausing, hiding notes, changing location or leaving the tab removes the player. The clip supplier controls regional availability. Never rehost the media.
- Model a pair of Era 300 speakers in the Home and After hours listening spaces. Check the cabinet, plinth, mounting plate and shell against the exported mesh. Retain the shared speaker orientation and listening seat. Phone vibration is optional, feature detected and disabled under reduced motion.
- Schedule Christmas for December 1 through January 5, inclusive in San Francisco. Use the fixed Home lintel and the first four bays of the walkway toward Fieldnotes. Leave doors, full path width and seats clear. Use the existing light cycle, three draw batches, distance culling and no extra point lights. Future events need their own date bounds, supports, visibility rule and clearance checks.

### Release checks

Use a clean export of the proposed Git tree for dependency installation, type checking, the complete test suite and a production build. Inspect desktop and phone viewports separately in the in-app browser, including arrival, inspection, exit, cancellation and navigation with a panel open. Check audio focus, pause, selection and actual media availability. After publishing, compare each served world model with its release bytes and check the public routes, previews, social image, sitemap and the missing-page response. Keep hardware performance, physical phone haptics and future regional availability separate from browser verification.

## December 13 • A shorter route from a skill to a running product

### Visitor journey

- Let a visitor start with the work. The Website menu, the three local shortcuts, the Work panel, the project catalogue, the project pages and the standalone reading routes all lead to the same projects. The map stays optional. Preserve the current camera and selected item when closing a preview.
- Put four recognizable project controls near the top of Website. Hovering with a mouse briefly or focusing a destination previews its local image. An explicit choice pins the selection, so crossing adjacent controls does not change a reader’s choice. A room button selects its preview. The cover and Live enter the reader. A project button goes directly to the running site.
- Identify a local document by its path and a deployed product by its hostname. A direct page link is always available. The four hosted sites are Aether, GitCue, Agentex and Zsh Autocomplete. Use Aether’s introduction first in Website. The project’s direct workspace link can still open the canvas. Include Prom10, Prismatrix, OctoDoc and Psych among direct external links in the catalogue. Do not manufacture addresses for internal rooms or require a live backend to read a case study.
- Render a single document after activation. Unmount it on Preview or close. Keep the local reading document’s navigation and fragment intact, including the selected case. Restrict outside readers to the explicit project list and leave their content under their own origin. Preserve the direct Open site link even if an external provider or embed is unavailable. Do not auto-submit credentials or invoke models.
- Use the same project symbol at its exhibit and in the menu. Let the visitor try the product, read the case in place, or open the full page. Keep project paging accessible at laptop heights and keep the route controls clear of desk text on phones.
- In Skills, start with AI agent systems. Show what the work involved, which tools supported it, the relevant builds and a way to inspect source or a deployed site where available. Match actual stack entries, titles and domains. Keep a clear reset for an empty result. In Projects, support arrow keys in the four-product switcher, load only the selected image and link to a concrete case in the same library.

### Rendering budget

- When arriving through a shared reading panel URL, wait to mount the world until the visitor exits the panel or needs the visual settings. Preserve an existing scene on subsequent panel opens. Stop scheduling WebGL frames behind panels, the menu or a hidden tab. Wake on input, motion, camera movement and return to the scene.
- Allow device-paced motion. Target 30 frames per second at rest in Auto, 20 in Power saver and 8 for the still clock. Do not interpret the sleep interval as an overloaded GPU. Power saver caps the pixel budget at 1.6 million and the pixel ratio at one, remembers the choice locally and retains the same landmarks. Auto starts with a 2.6 million pixel ceiling and can rise to 4.2 million on capable desktops. Measure actual frame cost and respond to sustained slow movement.
- Reuse projected light and reflection data between updates. Check the visible paved footprint before scheduling a deck reflection. Keep the final changed position pending when staggering the shadow and reflection passes. No changes to walking surfaces, collision geometry, camera paths or the SF clock are required for this pass.

### Acceptance checks

Run the regular clean install, type checks, all tests and production build against the release tree. Compare the same Home walk and light at the same backing resolution. Report draw calls, submitted triangle count and FPS as individual browser observations. Inspect native pixel density as well as desktop and phone layouts, especially the cross-origin documents. Test the shortcut strip, the reading menu, project switching, typed domain lookup, keyboard exit, selection, close camera, return to walk and pause. Confirm direct reading links and the live site after promotion. Device battery, thermals, physical phone input and older hardware need their own runs.

## Reading desk optics and stationary detail · December 13, 2026

### Visitor experience

Keep the original view of the desk and the reading route. In the Fieldnotes chapter and at Explore’s Reading desk, let a visitor select the physical camera or activate **Inspect camera**. Trace a ray through the pointer into the body and lens in world coordinates. Leave the vase, film, notebook and the rest of the table outside the hit area. Native scrolling and pinch gestures remain available on the chapter page. The Website menu stays accessible throughout.

Move the actual 3D eye and its target over 680 ms using eased interpolation. Fit the lens, upper controls, vase and six prints in portrait and landscape. Measure the actual side card on layout changes and move back along the sight line until the lens and nearest print clear its right edge. Align a partially scrolled Fieldnotes chapter once when entering inspection. Retract the quick links and reading card while the camera is close. Preserve the selected article, tour step and original pan and zoom. A second tap, **Back to desk** or Escape returns to reading. Walk exits the desk. Pause and resume keep the current position. Reduced motion cuts directly to the final framing. Changing chapters, stops or modes clears inspection.

### Model and materials

The Blender export keeps the camera, strap, contact sheet and vase in the existing Fieldnotes asset. The shell wraps around the grip. The lens has a hollow profiled barrel, engraved face, fluted focus ring, aperture and curved glass. Keep the iris visible from the visitor side, maintain contact where the body and strap rest on the desk and keep the printed sheet clear of the lens. Six different bay illustrations share the existing print atlas. Test the exported triangles, print UVs, material assignments and vertical clearances. The asset uses 13 primitives, 106,415 triangles and 2,202,604 bytes. Preserve the existing walking surfaces and furniture footprints.

### Frame and texture budgets

- Track motion and settled resolution separately. After the input grace period of 640 ms, allow 320 ms of stable paced rendering before enlarging the canvas. Restore the measured movement budget when the view actually moves. Keep a stationary frame through a menu wake. Suspend animation when the page is hidden, blocked or paused.
- Auto targets two samples per axis on ordinary displays and up to 2.5 on higher density panels. A canvas narrower than 570 CSS pixels has a 2.1 million pixel ceiling at rest. Larger views have a 3.6 million pixel ceiling at rest. Keep the existing movement budgets. Power Saver limits both to a ratio of one and 1.6 million pixels. Reduce the settled target under sustained missed frames and remember the lower ceiling for that view. Re-evaluate on view, size, density or graphics changes.
- Keep postprocessing targets aligned with the actual WebGL drawing buffer. Filter lettering and instrument textures at up to 8× anisotropy, 4× for small or coarse-pointer views, within the GPU limit. Use 4× filtering on the canvas displays. No second canvas, replacement photo or additional desk draw pass is required.

### Verification

Compare the exact Fieldnotes dusk fragment on a 1440 × 900 standard display and at native density. Check body and lens clicks, misses, reverse travel after a large rotation, the selected note, keyboard exit, pause, compact phones, the Writing shortcut and return to walking. Read the in-app 3D performance values at rest, with Power Saver, and on the Home studio approach at 1152 × 720. Separate the paced idle rate from active throughput. Clean-install, type-check, test and build the release tree, then compare the served model bytes to that build. Hardware validation on a physical phone and older laptop remains a separate check.

## Waterfront opening and sound choice · December 13, 2026

### First view

Both main entries start with an original animated print of the bay. The sun rises, the bridge is drawn, a ferry crosses its reflection, and the city lights come into view. The type changes from Home to Build to Play to Write at 880 ms intervals. Each word uses a chapter face and its own line drawing. The hand-drawn signature and full name finish the 4.64-second sequence. The first rendered frame of the world and the end of the lettering are independent requirements. Loading early cannot cut off the animation. If loading takes longer, hold the print with a status message and an accessible story link.

### How visitors enter

- **Explore** waits at the completed print with Enter with sound, Enter silently, Replay intro and Read the story. There is no timeout on the decision. A returning listener also gets the silent hold. Skip and the first Escape during the titles advance to the choice. Escape at the choice enters silently. Replay restarts the lettering and the print together.
- **Scroll** reveals the portfolio automatically over 1.5 seconds. The desk appears in the opening and settles alongside the text on wide screens and above it on narrow screens. Skip passes directly to the portfolio when ready.
- **Direct routes** to articles, rooms, exhibits, the world map, text panels and specific non-Home chapter anchors stay direct. Keep /story available at every loading stage. Graphics failures must release the dialog so reading and work links remain usable.
- Keep focus within the modal. Preserve a visitor's focus on the story link, move focus from Skip to the primary action when the choice appears and return it to the stage on arrival. Until landing, disable walks, gestures, shortcut keys and tour progress. Start the eight-second movement hint on landing. With reduced motion, show a settled print and skip camera travel. A hidden tab suspends the titles and camera.

### Handoff to the live scene

Use the period of the signature as a falling light. As it meets the sun, open a circular window through the print to the real rendered scene. Use the renderer's own clock with a maximum advance of 65 ms. Clear the aperture by 64.2% of the transition. On Explore the full descent lasts 2.35 seconds. Each district has its own starting angle and resolves to its existing player and follow camera. Preserve weather, the San Francisco clock and current destination. Reveal the navigation after landing. The approach only moves the eye and look target. The player's collision geometry and walkable surfaces remain unchanged.

### Sound

Resume audio directly during the affirmative gesture. Play a short stereo phrase of glass tones over a filtered swell. Music and interaction levels control their respective layers. Keep the existing volume, channel mutes and foreground media behavior. Silent entry disables listening, with the normal sound button available after landing. The five bars on this button sample the limited output every 90 ms while active. Reuse the analyser, stop sampling on pause or hide and keep the icon still under reduced motion.

### Release checks

Exercise both choices, replay, the direct reading path, keyboard focus, pointer entry, pause, resume, opening a desk, inspection and returning to walk. Inspect the full-size print, first live frame, final landing, HUD and compact guide in desktop and portrait captures. Check the four approaches against scene clearances and the standing avatar, cover timing and aperture clearance across frame rates, and verify the sound graph, channel mutes and cleanup. Browser meter activity verifies a signal in the app. Listening on physical speakers and measuring older hardware are separate checks.

### Timing on a fresh visit

The initial browser check found a 3.3-second frame gap while the GPU prepared the waterfront. Replay was smooth, but a first visit could pass over the middle titles. Fetch and decode the models, materials and lighting in parallel with the opening. Drive the print and type from one visible animation clock capped at 65 ms per frame. Defer mounting the 3D canvas until the signature settles, the visitor skips, or reduced motion is active. Keep the completed artwork in view during first draw. On a fresh 390 × 844 browser run, all four words and the signature were visible in order, with the first sound choice ready around 8.5 seconds from navigation. This is a browser observation rather than a device guarantee. The remaining first-draw cost is separate from the 4.64-second animation.
