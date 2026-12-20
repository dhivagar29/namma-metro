# Namma Metro — Drive Bengaluru

Live: https://namma-metro-1a93.vercel.app

A Bengaluru metro cab driving sim, built with **Vite + TypeScript + React Three Fiber**. Drive **all 37 consecutive Purple Line stations**, Whitefield (Kadugodi) → Challaghatta. The exact existing English station strings and order are locked in tests; no stations were renamed or skipped.

Choose **Start driving** for the full line or open **Route map** to try Whitefield Sprint (3 stops), City Underground (6) or Western Run (4). Switch between sunset, night and monsoon from the title or pause menu. The full line autosaves locally after boarding at each stop; short runs leave that checkpoint alone. Continue on the same browser and domain.

Each stop earns 100 points. Coast at least 120 m per hop for 50 more. Clean stops earn a streak bonus of 100–500 points. The countdown anticipates a 300 ms reaction to “Brake now”; sustained service braking around the cue can achieve a clean stop without ATP.

### Daily express

Choose **Route map → Daily express → Select route** to drive three consecutive stations. The route changes at midnight in Bengaluru and cycles through all 35 starting points. Weather is suggested, and you can change it. Finish to build a daily streak. A perfect run earns 700 points including two clean stops and both coasting bonuses. Your best score and fastest tie are saved on this device, separately from the full-line checkpoint.

### Braking

A lower tone sounds about three seconds before braking. The high tone marks the brake cue. The meter then predicts how far short or long a sustained service brake will stop the train. Aim for green. If the prediction is more than 5 m short, release to coast, let the train roll closer and reapply. A rising pair of notes confirms a clean manual stop. The wayside lamp stays red during boarding and turns green once the departure interlock releases.

## Run

Node.js 22.12+ (or 20.19+).

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

## Controls and duty

| Control | Action |
| --- | --- |
| W / Up (hold) | Apply power; release to coast |
| S / Down (hold) | Service brake; release to coast |
| Space (hold) | Emergency brake |
| D | Open doors when stopped and within ±8 m; close after boarding |
| M | Mute/unmute effects, ambience, and PA |
| R | Toggle Metro FM, an original synth loop generated locally and ducked under the PA |
| C / 1–4 | Cycle cameras or select cab, chase, front view or trackside directly |
| X | Coast after using latched power or service braking |
| Esc | Pause/resume |
| Drag windscreen | Limited seated head movement |
| Double-click windscreen | Centre view down the rails |
| Dashboard buttons | Latched Power / Coast / Brake; emergency button toggles |
| All 37 stops | Inspect the complete route without changing position |

1. **Start driving.** Start at Whitefield with the doors open.
2. Wait **5 seconds** for passenger exchange. Boarding ticks and the progress bar track the dwell.
3. Press **D**. A **2.5-second closing warning** and motor sound play. Traction stays inhibited until the doors lock and the departure tone sounds.
4. Hold **W** to accelerate. Release to coast. Brake using **S**, the distance display, and the brake guide. The speed limit is **80 km/h**.
5. Stop within **±8 m** of the yellow S marker. Only a fully stationary, aligned train can open its doors.
6. Board once at every station. Boarding at Challaghatta completes the duty and displays stops, passengers, and time.

Manual traction and service braking ramp smoothly; coasting preserves momentum. Stylized ATP aims about 1 m before the marker. It protects mandatory stops through continuous deceleration, with no arrival teleport, position snapping or auto-departure. Repeated door presses cannot skip stops, bypass closing, or farm passengers. Losing focus or switching tabs pauses the duty, clears traction, and silences audio.

## Cab and Bengaluru world

- Bilingual station and approach indicators, a dashboard with keyboard and touch controls, and a route map available throughout the drive.
- Seated, forward-facing windscreen view; deep rubberized worktop with rounded wrist edge, inclined service panels, recessed speed/effort gauges, grouped pushbuttons and toggles, notched master-controller lever, Purple header trim, demister grille, and a windscreen wiper that sweeps in monsoon weather. Door-circuit, ATP/emergency, and traction lamps follow the existing simulation; the physical gauges show speed and acceleration. Mesh controls are visual counterparts to the keyboard/HTML controls.
- Legible speed dial, English/Kannada destination, door-lock lamps, ATP/trip status, duty clock, passengers, and boarding/stop-marker guidance.
- Twin standard-gauge tracks, dense concrete sleepers, metallic rail heads, covered third rails, and concrete viaduct beams and piers above the streets.
- Raised platforms with yellow tactile edges, repeating canopy supports, benches, bilingual Purple station boards, waiting passengers, exit signs, and Majestic Green interchange signage.
- Bible-aligned twin oval tunnel tubes on hops 18–22 (MG Road → Cubbon Park → KSR), with lining joints, cable troughs, cool fluorescent strips, platform chambers and bulkheads. Surface landmarks appear only on orientation boards underground. KSR stays enclosed for the final 48 m of its platform before the Magadi Road portal.
- Warm dusk, layered rain-tree canopies, ribbon-window IT towers, mall crowns and fins, temple gopurams, church towers, lake edges, markets, residential balconies, campuses and the open Challaghatta fringe. Painted landmark plates identify ITPB, Phoenix Marketcity, VR Bengaluru, MG Road, RVCE and the other bible tags. Depot tracks and sheds lower the horizon on both Baiyappanahalli approaches; a silver/Purple six-car metro passes on the adjacent track.

Procedural scene geometry and canvas-painted signs are original work. The supplied Wikimedia diagrams informed Purple/Green wayfinding and the compact route strip; source images are not loaded into the game. The English station names remain the supplied route contract. Distances, terrain transitions, architecture, and ATP are illustrative, not surveyed operating infrastructure or a training tool.

## Liveliness

Slower traction build, a distinct service-brake bite and gentle final release give the train more weight. Cab sway, panel vibration, P/N/B lamps and brake glow follow speed and applied effort. The existing desk strip explains door/ATP inhibition and shows signed berth distance: **clean manual stop within ±5 m**, aligned within ±8 m, or **ATP-assisted stop**, retained through boarding.

The opposing set has a continuous approach, headlamp spill and matching whoosh. **64 moving vehicles in four models with two detail levels each** include auto-rickshaws, buses, hatchbacks and saloons. Traffic switches to simplified geometry beyond 85 m and disappears outside the active camera range or inside tunnels. Dusk progresses gently, portal lighting/fog blend, and landmark plates gain contrast. Crowds stay at **32 people / five batches per station**, with varied silhouettes, staggered boarding after door release and everyone clear before closing. Distant updates drop to 5 Hz. Hidden travelers are omitted from the GPU buffers.

Motor load, brake effort, rail bed and joint ticks follow the simulation. The **nine-WAV pack is unchanged**; procedural rail/pass buffers add under **128 KiB** in memory after duty starts. Mute/pause cancel one-shots and speech; restart clears old levels.

## Soundscape

Nine original, deterministic **22,050 Hz PCM WAVs** live in `public/audio/`. Regenerate them with **`npm run audio:generate`**; Node alone is sufficient.

| Sound | Trigger / mix |
| --- | --- |
| Door open / close motors | Valid door opening; final 1.2 seconds of closing |
| Closing warning | Five pulses across the closing interlock |
| Departure beep | Doors physically lock; next consecutive station becomes active |
| Traction hum | Applied load and speed set level/pitch; quieter on power cut, with a separate rolling bed |
| Soft brake hiss | Follows applied service/emergency/ATP brake effort, softening at standstill |
| PA chime + speech | Once per approach, **560 m before the next marker**, ahead of the braking zone |
| Platform murmur | Indistinct synthesized crowd formants while doors are open |
| Passenger ticks | Shared boarding phases and completed passenger exchange |
| Rail bed / joint ticks / pass-by air | Seeded Web Audio synthesis, speed/distance coupled; no extra WAV downloads |

PA says **“Next station: <exact English name>”**, then Kannada with an installed `kn-IN` voice, or **“Mundina nildaana: <name>”** through the available English voice. English and Kannada captions remain visible during approach, including when muted. Web Speech voices are supplied by the browser/OS; if speech is unavailable the PA chime and captions still work. These are synthesized announcements, not official BMRCL recordings.

A master Web Audio bus handles all loops and effects; PA ducks the other sounds. M cancels pending/current speech and one-shots and mutes the bus; unmute does not replay muted events. Pause cancels one-shots and PA, and silences loops; resume reschedules interrupted PA. Restart clears the old station announcement and reuses the existing loop sources. Asset failures fall back to synthesized tones and traction without stopping the sim.

Anton, Inter and Noto Sans Kannada are bundled via Fontsource. Canvas signs repaint when the local font loads.

## Shipped Purple Line

1. Whitefield (Kadugodi)
2. Hopefarm Channasandra
3. Kadugodi Tree Park
4. Pattandur Agrahara
5. Sri Sathya Sai Hospital
6. Nallurhalli
7. Kundalahalli
8. Seetharamapalya
9. Hoodi
10. Garudacharpalya
11. Singayyanapalya
12. Krishnarajapura (KR Pura)
13. Benniganahalli
14. Baiyappanahalli — at-grade
15. Swami Vivekananda Road
16. Indiranagar
17. Halasuru
18. Trinity
19. Mahatma Gandhi Road
20. Cubbon Park — underground
21. Dr. B.R. Ambedkar Stn., Vidhana Soudha — underground
22. Sir M. Visvesvaraya Stn., Central College — underground
23. Nadaprabhu Kempegowda Stn., Majestic — underground; Green interchange signage
24. Krantivira Sangolli Rayanna Railway Station — underground
25. Magadi Road
26. Sri Balagangadharanatha Swamiji Stn., Hosahalli
27. Vijayanagara
28. Attiguppe
29. Deepanjali Nagar
30. Mysuru Road
31. Pantharapalya–Nayandahalli
32. Rajarajeshwari Nagar
33. Jnanabharathi
34. Pattanagere
35. Kengeri Bus Terminal
36. Kengeri
37. Challaghatta

All other stations are elevated. Station order follows the supplied brief; the 36 inter-station distances use the supplied Notion Purple Line bible / Vonter GTFS shapes metres, totaling 43.377 km. A duty takes approximately 50 minutes depending on driving. Green Line is not playable.

## Per-hop corridor

[`src/corridor.ts`](src/corridor.ts) imports all **36 hops** directly from [`refs/notes/corridor-bible.json`](refs/notes/corridor-bible.json), validates their station names/order/metres against `routes.ts`, and exposes exact cumulative boundaries. The 29 elevated hops, two at-grade hops (12–13), and five underground hops (18–22) use the bible layouts, independently of the station type displayed by the existing HUD.

[`src/landmarks.ts`](src/landmarks.ts) maps every tag to a named procedural kit. Fixed seeds and hop-relative anchors vary massing, skyline height, facade rhythm, greenery, signage and street frontage. Phoenix has a warm stepped crown; VR has a dark facade and bronze fins; medical buildings have lit crosses; temples have tiered gopurams; RVCE sits in a leafy campus belt. Generic bible tags retain generic names rather than inventing specific businesses. These are stylized corridor cues, not surveyed replicas or exact real-world landmark placements.

## Environment / visual fidelity

The running tracks now stream with the corridor: rust-dark webs, bright steel heads, 0.8 m concrete sleepers with rail seats, slab plinths, drainage, covered cable trays and capped, striped parapets. Raised handrails stop before every platform. At-grade lines and depot sidings use dusty ballast shoulders; tunnels retain separate bore floors and gain darker lining joints and cable brackets. Rail gauge, running height and cab coordinates are unchanged.

Landmarks gain podiums, setbacks, roof parapets, AC plant, water tanks, balcony depth, industrial vents and weathered bases. The rain trees use intersecting curved surfaces with alpha-tested branches and leaves. The shader suppresses edge-on slivers. A shared texture atlas supplies four facade types with shaded balconies, glass and service fittings. A procedural shop layer retains Kannada street signs. The metro uses two passenger window textures, a separate cab glass finish, and a coarse reflection sampled from the same facade atlas. The reflections approximate surrounding buildings without a second scene render. The opposing service shares the six-car model, with a lighter roof and locked doors. Shared plaster, concrete, steel, teal glass and foliage finishes respond to the existing lights. One deterministic **128×128 grain texture (64 KiB before mipmaps)** adds mineral wear without downloads; its projection stays fixed to the instances and it is disposed with the shared assets.

Shaded window grids, street frontage, lit platforms and local murals layer over the existing route. Weather controls the sky texture, fog, lamps, directional lighting and rain. The title art, three skies and four-panel mural atlas are original GPT Image 2.6 illustrations generated via Sume and bundled in `public/` as WebP. No game client calls an image service.

## Performance

[`src/CorridorChunk.tsx`](src/CorridorChunk.tsx) streams a 160 m grid, split at exact hop boundaries: one cell behind and five ahead (at least 640 m ahead throughout a cell). At most nine slices mount across hop/portal edges. The shorter view streams three cells ahead and mounts stations up to 550 m from the current cell origin. The longer view mounts them up to 900 m ahead. Solid, concrete, steel, glass, foliage, rounded forms and fluorescent fixtures use shared geometries/materials and instanced batches; each slice's signs share one painted texture atlas and draw call. Instance buffers and sign atlases are disposed on stream-out; shared resources live until the world unmounts. No full-route geometry cache accumulates.

A deterministic check of **every 160 m streaming cell** peaks at **14,541 instances / 54 scenery batches**, including the main track, with at most **2,464 instances in one slice**. This remains inside the original 15,000-instance / 54-batch test limits. Cab, stations, traffic, LED boards and passing train are excluded. These are geometry budgets, not measured GPU timings. The world moves relative to the cab. The mobile budget caps rendering at 950,000 pixels and 1.6× density. Desktop caps are 2.24 million pixels and 1.5× density. Software rendering uses 0.65×. A single 1024×1024 directional shadow map runs on faster hardware outside night mode. A CSS vignette avoids a full-screen WebGL postprocessing pass.

The title loads without Three.js. On slow frames the renderer lowers resolution, turns off shadows, reduces foliage overdraw and uses a shorter, less detailed distant corridor. The lighter mode combines opaque mineral surfaces in one diffuse batch per slice and drops subpixel rail clips. The instrument panel batches fixed pieces separately from the moving gauges and controller. A 20 ms timer advances the simulation. The renderer projects at most one step ahead to smooth travel between updates. Quality drops when frame times exceed 38 ms and recovers below 22 ms, measured over windows of at least 1.25 seconds and 15 frames. Vite warns about the lazy Three.js chunk. The browser test samples the cab with SwiftShader (CPU rendering); use a hardware-accelerated browser for play.

## Verification

`npm test` covers the full route and each short duty, manual stopping precision, coasting and streak points, checkpoints, interlocks, ATP, PA, WAV integrity, radio and audio lifecycle. Audio mocks verify control flow, not audible quality.

The 13 corridor tests cover bible alignment, exact boundaries, gap-free bounded streaming, deterministic placement, complete tag coverage, distinct elevated geometry, underground surface exclusion, the KSR exit, full platform chambers, radial raycasts against both tunnel linings, train clearance, smooth grade transitions, projected landmark readability through the existing cab windscreen, and the instance/batch budget.

The environment tests cover shared material routing/disposal, deterministic grain and shader injection, rail continuity, sleepers and foundations, platform handrail exclusion, detail limits, every streaming-cell budget and baseline file hashes.

For operator verification on a machine with Playwright and Chromium:

```sh
npm run build
# Install/use Playwright in your local tooling first.
npm run verify:browser
# Optional tooling paths:
# PLAYWRIGHT_MODULE=/absolute/path/to/playwright CHROME_PATH=/path/to/chrome npm run verify:browser
```

The browser script intercepts built files locally unless `GAME_URL` is set. It checks departure, emergency braking, four cameras, the daily route selector, weather, six viewport sizes, audio controls, saved progress and City Underground. It also starts a separate emulated touch browser and drives with taps across portrait and landscape orientations. Screenshots go to `artifacts/`.

## Credits

The first mid-hop LED (hop 0, Whitefield → Hopefarm Channasandra) shows the sold Swiggy “Taste Meets Speed” still creative supplied by Dhivagar; all other mid-hop LEDs remain **ADVERTISE HERE** demo slots, with a procedural **SAMPLE LOOP** on alternating hops. Screens stream with the corridor; at most two animate at 10 fps. To swap content without remeshing, pass `source={{ kind: 'image', url: '/textures/demo.png' }}` to `Billboard`, or `source={{ kind: 'canvas', canvas, paint: seconds => drawFrame(seconds) }}` for animation (including decoded GIF frames). Keep sources stable and load any future GIF decoder only for mounted live slots; a GIF URL alone is a still image slot. Canvas producers own decoder cleanup; boards dispose their GPU textures/materials.

Station-wall demo uses fictional **KANAKA FILTERS** (geometric mark only) after Whitefield — not a real brand; no BMRCL/Namma marks on the ad panel.

| URL / source | Author / license | What is used |
| --- | --- | --- |
| `public/textures/facades.webp`, `rain-tree.webp`, `windows.webp` | Original AI-generated texture artwork created for this project with OpenAI image generation | Architectural surfaces, cutout tree and commuter window details, bundled as WebP |
| [`scripts/generate-audio.mjs`](scripts/generate-audio.mjs), [`public/audio/LICENSE.txt`](public/audio/LICENSE.txt) | Original procedural synthesis; [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) for generated WAVs | All nine sound assets; no recordings or third-party samples |
| [Notion Purple corridor views](https://app.notion.com/p/3e13fc78756e81a8bba2df5e172dbff2), local [`corridor-bible.json`](refs/notes/corridor-bible.json) | User-supplied corridor bible | All 36 hop layouts and landmark tags; imported directly and checked against the existing route metres |
| [OpenStreetMap contributors / copyright](https://www.openstreetmap.org/copyright) | Geographic cross-check reference | No OSM tiles, imagery or geometry are bundled. Runtime placements are stylized from the supplied bible, not surveyed OSM coordinates |
| `src/World.tsx`, `src/corridor.ts`, `src/landmarks.ts`, `src/CorridorChunk.tsx`, `src/Cab.tsx`, `src/PassingMetro.tsx`, `src/geometry.tsx` | Original project work; no third-party model/texture assets | Cab, hop-specific landmark/station/tunnel/viaduct kits, city, traffic, train, painted boards |
| [Tyne and Wear Metro train cab 02](https://commons.wikimedia.org/wiki/File:Tyne_and_Wear_Metro_train_cab_02.jpg) | Chris McKenna (Thryduulf) / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); photographed with the driver's permission | Reference in `refs/images/cab/` for the deep shelf, inclined instrument fascia, round bezels, and grouped switches. Original retained unmodified; inspiration only, no photo pixels shipped |
| [Tokyo-Metro Series05R Cab](https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series05R_Cab.jpg) | MaedaAkihiko / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Reference in `refs/images/cab/` for the molded worktop, controller gate, train-status display, panel fasteners, and window framing. Original retained unmodified; recreated with meshes and original procedural markings |
| [BMRCL Metro Map](https://commons.wikimedia.org/wiki/File:BMRCL_Metro_Map.png) | Sam2905 / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Supplied reference in `refs/images/`; Purple/Green map conventions. Original image retained unmodified; no image pixels in the runtime |
| [Bengaluru Urban Rail Transit Diagram](https://commons.wikimedia.org/wiki/File:Bengaluru_Urban_Rail_Transit_Diagram.png) | Footy2000 / [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Supplied network reference; original retained unmodified, not bundled in the game |
| [NammaMetroSchematic](https://commons.wikimedia.org/wiki/File:NammaMetroSchematic.png) | Supplied reference; file license not independently verified here | Retained in `refs/images/`; not used in generated assets or shipped in `dist/` |
| [Noto Sans Kannada](https://fonts.google.com/noto/specimen/Noto+Sans+Kannada), [license](https://github.com/google/fonts/blob/main/ofl/notosanskannada/OFL.txt) | The Noto Project Authors / SIL Open Font License 1.1 | Local Kannada UI and canvas labels |
| Browser Web Speech API / device voices | Browser/OS-provided service; no voice files redistributed | English + Kannada or Kannada-style PA synthesis |
| `src/routes.ts`, original project route contract | User-supplied station names | All 37 exact English names, their order, and Kannada labels |

No commercial game rips, private CCTV, login-gated assets, downloaded official PA samples, or full-screen reference-photo backgrounds are used.
