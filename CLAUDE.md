# CLAUDE.md

Guidance for Claude when working in this repository.

## Project context

**Stezhka** (Ukrainian for a small forest path) is a pocket naturalist's notebook. Point it at a birdsong, a tree or a footprint and it says what it most likely is, why it thinks so, and what is worth knowing. Every find becomes a page in a field journal. It starts with the nature of Warsaw and central Poland, in English and Ukrainian.

It is a personal project, built for fun and learning, with no business goals: it should be a joy to use and to build.

**Platform:** an installable, offline-first web app (PWA), used mostly on phones. Vite, React and TypeScript, client-only. There is no backend of our own. The one exception allowed is a tiny function that keeps a third-party API key out of the bundle. Everything that can run on the device does.

- `docs/product_brief.md` holds the features and the look: palette, type, drawn elements, accessibility. Read it before any feature or UI work.
- [Fieldbook mockups](https://claude.ai/artifact/2s8v6jnn48Rby9gwBTfxWh#page-dcb81aee8d83) show five screens drawn under the working name Fieldbook. Check UI work against them.
- `docs/implementation_plan.md` holds the phases, stack, data sources, ADR list, evaluation table and progress log. Read it before starting a phase, and update it as described in *Tracking progress*.

Three things set this project apart and must survive every change:

1. **Honest identification.** Candidates with probabilities that mean something, clues taken from the evidence, place and season accounted for, and "I don't know" when nothing fits. The goal is that people learn to see the clues themselves, not just collect labels.
2. **The naturalist's notebook look.** Paper, ink, watercolour and handwritten margin notes, drawn rather than rendered, with legibility and accessibility intact.
3. **Works in the forest.** Offline in the field, private by default, and safety rules that never bend.

## Core principles

- **Concise over clever.** Smallest amount of code that solves the problem clearly.
- **No premature abstraction.** Layers, factories and config switches wait for a second concrete use case.
- **Platform first.** Use Web Audio, Canvas, SVG, IndexedDB, `Intl` and View Transitions before adding a library.
- **Light enough for a phone on mobile data.** Every dependency adds download size. Heavy assets like the bird model load lazily and stay cached.
- **Readable beats compact.** Concise is not the same as obfuscated.
- **Delete more than you add.** When refactoring, the diff should usually shrink.

## Git workflow

- **Branch per change.** Features and fixes land through branches, never directly on `main`: `feat/<slug>`, `fix/<slug>`, `chore/<slug>`, `docs/<slug>`.
- **One concern per branch.** If scope grows, split.
- **Commit messages: short, imperative, descriptive. No filler.**
  - Good: `feat: draw live spectrogram on graph paper`
  - Good: `fix: flush the resampler so a recording's last window isn't lost`
  - Good: `chore: pin onnxruntime-web and drop the unused webgpu bundle`
  - Bad: `updates`, `WIP`, `various changes`, `fixed stuff`
- **Squash noisy histories before merging.** Keep `main` linear and readable.
- **Secrets live in `.env`; commit `.env.example`.** API keys (Pl@ntNet, xeno-canto) are secrets. A `VITE_`-prefixed variable is compiled into the bundle, so secrets never carry that prefix.
- **Model weights, evaluation audio and real recordings, photos or locations stay out of git.** Models are fetched by `pnpm fetch-models` against a pinned URL and SHA-256. The species pack and optimised illustrations *are* committed: they are source content, and their diffs show exactly what changed.

## Code quality

- **`pnpm verify`** (typecheck, lint, unit tests) is the one gate. Run it before calling anything done, and exercise behaviour changes in the running app.
- **Strict TypeScript.** Model uncertainty in the types (`T | null`, discriminated unions) so the compiler is satisfied honestly. Code uses no `any` and no non-null `!`.
- **Pinned dependencies**, with the lockfile committed.
- **Tuning parameters** (thresholds, calibration, coin sizes, the location-coarsening grid, region bounds) live in typed modules under `src/config/`.
- **Logging** goes through a small levelled wrapper. Log model and pack versions, inference timings and queue sizes. Audio, images and coordinates stay out of logs.
- **Boundaries, enforced by lint:**
  - `src/identify/` is pure TypeScript (no React, DOM or network) and tested exhaustively.
  - Network calls live in `src/clients/`.
  - BirdNET inference and long FFTs run in Web Workers.
- **Tests where it matters:** identification maths, track measurement and scoring, season and time logic, location coarsening, Ukrainian plurals, the species-pack schema and storage migrations. Visual components get a Playwright check or a pass on a real phone.
- **Real phones are the target.** Playwright's WebKit is not iOS Safari. Anything touching the mic, camera, storage or install flow is checked on a real iPhone and a real Android phone before it counts as done.

## Identification practices

### The honesty rule (most important rule in this repo)

An answer is only as confident as its evidence. Every identification is either a list of candidates, each with a calibrated probability and evidence-backed clues, or an explicit "I don't know" that says what would help.

- **Never a bare label.** The `Identification` type allows exactly two shapes:
  - `candidates`: each with a probability and clues, plus the share left for "something else".
  - `unknown`: with hints on what would help.

  Keep it at two.
- **Probabilities must mean something.** Raw model outputs are not probabilities. BirdNET scores are per-species sigmoids that don't sum to 1, and Pl@ntNet scores are uncalibrated. Before showing a percentage:
  1. Apply the place-and-season prior.
  2. Normalise over the candidates plus "something else".
  3. Calibrate on a held-out evaluation set.

  Show whole percents.
- **Clues come from this evidence.** A clue points at something measured in *this* recording or photo (a time span, a frequency band, a measured length, a toe count the user confirmed), or at the place-and-season prior. Presenting the species page's "how to recognise" text as a reason is a bug, as serious as data leakage. The `Clue` type requires an evidence reference.
- **"I don't know" is a feature.** Below the configured thresholds, return `unknown` with what would help: a photo of the whole trail, a closer shot of the bark, a few more seconds of song. Thresholds move only when an evaluation result justifies it, never to make a demo look better.
- **Place and season are part of every answer.** A species that doesn't live in the region is ruled out, and the user can see why. A species that is out of season is down-weighted, not silently dropped.
- **One scorer.** The evaluation scripts import `src/identify/`, so the app and the evaluation always run the same scoring code.
- **Report failures.** Record where an identifier is weak (confusable species, winter recordings full of traffic noise, prints in wet snow) in the evaluation table as plainly as where it is strong.
- **Test every scoring change.** Any change to scoring, priors, calibration or thresholds needs a test. If it moves the numbers, update the evaluation table too.

### Evidence

- **Audio:** request the mic with `echoCancellation`, `noiseSuppression` and `autoGainControl` turned off, because browser voice processing wipes out birdsong. BirdNET+ expects 32 kHz mono in 3-second windows. Resample with `StreamResampler`, which low-passes and is tested with known tones, and flush it at the end of a recording.
- **Photos:** real-world lengths come only from a scale reference (a coin of known diameter, or the user's calibrated hand). Without a scale, there is no length clue. A strongly tilted photo, where the coin shows as an ellipse, gets a warning.
- **Keep the evidence** behind every saved find: the clip, the photo, the measurements. A find whose evidence is gone can't be re-checked.
- **Provenance:** every saved identification records the identifier version and the species-pack version that produced it.

### Species pack

- The regional pack (`data/pack/`) is the single source for species names, groups, weekly presence, habitat hints, sensitivity flags and illustration credits. `scripts/build-pack` builds it and validates it with the same zod schema the app uses to load it.
- Every species has a Latin, an English and a Ukrainian name, each taken from a real source. A missing name fails validation and is filled in by hand; machine translation gets species names wrong.
- Every illustration, recording and model carries its licence, source and attribution. The build fails without them, and the in-app credits page is generated from them.

### Time and place

- Store instants as UTC ISO-8601 strings, together with the IANA time zone at capture. Display them in that local time, because the diary says what time it was *there*.
- Seasonal logic uses the week of the year in local time. Sunrise is computed on the device.
- Exact coordinates stay on the device. Anything that has to leave it, such as an area query for "what's around", is coarsened first.

## The interface: a naturalist's notebook

The brief specifies the look; this section records the rules and the traps the brief doesn't mention.

- **Tokens:** colours, type and spacing live in `src/ui/tokens.ts`, and components use tokens only.
- **Seeded wobble.** Jitter is seeded per element, so a drawn frame looks the same on every render.
- **Fonts are self-hosted, with Cyrillic subsets.** **Fraunces has no Cyrillic** (it ships Latin, Latin Extended and Vietnamese only). Ukrainian headings use the Cyrillic fallback serif set in the tokens, so check every heading in both languages.
- **Contrast ≥ 4.5:1 for text** on both paper colours, checked by a unit test over the tokens. Two brief colours fail as text on paper: sky blue `#5B7F96` (3.6:1) and ochre `#A8741F` (3.4:1). Use them for washes, icons and large marks. Text in those roles uses darker variants.
- **Discovery types differ in lightness.** In the brief, moss and rust have almost the same lightness (relative luminance 0.124 and 0.121), so the tokens adjust one of them. Every discovery type also carries an icon or a label.
- **Touch targets ≥ 44×44 px**, drawn buttons included, checked in Playwright.
- **Calm.**
  - The only haptic is one light tap when a new species joins the collection, and only where `navigator.vibrate` exists. iOS Safari has no `navigator.vibrate`.
  - Ink draw-ins and page turns switch off under `prefers-reduced-motion`.
- **Every string goes through i18n** (English and Ukrainian from day one), as ICU messages. Ukrainian has one, few and many plural forms ("1 вид, 2 види, 5 видів"), so counts always use plural rules.

## In the field

- **Offline first.**
  - The app shell, fonts, species pack, illustrations and bird model are cached, so Listen and Tracks work with no signal.
  - Work that needs the network goes into a queue that runs once the phone is back online, and the interface says it is waiting.
- **The notebook lives on the device.**
  - Request persistent storage, and nudge people to install the app to the home screen, because iOS can clear storage for sites that aren't installed.
  - Keep export and import of the whole notebook working: it is the only backup.
  - On-device database migrations are forward-only and tested, so an upgrade never loses a notebook.
- **Private by default.**
  - Recordings, photos and places leave the device only through an explicit action that says where they are going, with EXIF stripped.
  - Ship our own code only: no analytics, no third-party scripts, no font CDNs.
- **Safety rules that never bend.** A schema or a test enforces each one:
  - **Mushrooms are identified to species only.** Stezhka never says whether anything is edible or poisonous. The fungus schema has no such field, and the pack build fails on edibility words in English and Ukrainian.
  - **Sensitive locations are coarsened.** Every share or upload goes through one function that coarsens the locations of sensitive species, nests and dens, and that function is tested. Only the user's own backup keeps them exact.
  - **Watching, not luring.** Tips encourage watching from a distance. Bird recordings are for listening at home, never for drawing birds closer: the "learn by ear" quiz plays songs to the user, never into the forest.

## Ask before acting

When unsure, stop and ask. Specifically:

- Changes to the `Identification` or `Clue` types, the probability or calibration method, or the "I don't know" thresholds
- New external data sources, APIs or models, and anything that sends user data off the device
- Dependencies beyond the stack in the plan, especially heavy ones
- Anything touching the safety rules or the sensitive-species list
- Departures from the brief's palette, type or drawn style
- Licensing questions about any asset or model
- On-device database changes that could lose someone's notebook
- Anything that rewrites git history on shared branches

## Handing work over for testing

When a change is ready for the user to try, run `pnpm phone` in the background and give them:

- the Mac and phone addresses it prints;
- the absolute path of the test backup it writes (`.cache/test-notebook.json`), to restore on the Backup page;
- what to check, screen by screen, on the Mac and on the phone.

Only one preview can run per project: stop any earlier one first, and leave this one running until the user is done. Over plain http from the phone there's no install, offline, persistent storage or microphone; those need the Mac's localhost or the HTTPS deploy, so say which checks belong where.

## Tracking progress

`docs/implementation_plan.md` is the progress record. When a change completes a checklist item, do all three in the same branch:

1. Tick the item.
2. Update the phase's row in the status table.
3. Add a line to the progress log.

Tick a phase only when its "Done when" holds, including the real-phone checks it names.
