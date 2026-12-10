# Implementation Plan: Stezhka, a pocket naturalist's notebook

> **Goal:** an installable web app, used mostly on phones, that helps a non-expert find out what lives around Warsaw and central Poland by listening (birds), looking (trees and plants) and reading signs (tracks). It works offline in the forest and turns every find into a page of a field journal.
>
> **Headline:** honest identification. Every answer is calibrated candidates with clues taken from the evidence, checked against place and season, or "I don't know" with what would help.

The product brief is [`product_brief.md`](product_brief.md). This file tracks *how* the brief gets built, and how far along it is.

---

## Progress

**How to use this file:**

- **Statuses:** `todo` · `in progress` · `done` · `parked`.
- **Ticking:** tick an item `[x]` in the same branch as the change that completes it.
- **Done when:** a phase is `done` only when its **Done when** holds, including the real-phone checks it names.
- **Log:** add a line to the [progress log](#progress-log) for every merged change that ticks something.

**Current focus:** Phases 7 and 8 are built and wait on the field: a morning with several singers, and about 20 plants in leaf or flower. Phase 5 (Snap) waits on a field test of Warsaw trees and the bud check; Phase 4 (Listen) waits on a field session; Phase 6 (Tracks) has its screen, scorer and a cited table for 28 of 37 species and a bird's-foot question, and waits on rows for 9 birds and a field test. Phase 3 waits on a phone check and on bird and mammal descriptions; Phases 0 and 1 wait on their real-phone checks. The shell is deployed at https://tomeelow.github.io/stezhka/.

| # | Phase | Season | Status |
|---|---|---|---|
| 0 | Setup and risk spikes | Winter | in progress |
| 1 | Foundations: notebook look, languages, storage, species pack | Winter | in progress |
| 2 | Honest identification core | Winter | done |
| 3 | Field journal and species pages | Winter | in progress |
| 4 | Listen: birds with the live spectrogram | Winter | in progress |
| 5 | Snap: trees from bark and buds | Winter | in progress |
| 6 | Tracks in the snow | Winter | in progress |
| W | Winter release | Winter | in progress |
| 7 | Spring pack; Listen becomes the main mode | Spring | in progress: waits on a field morning |
| 8 | Snap: leaves and flowers | Spring | in progress: waits on a field test |
| 9 | Dawn chorus recorder | Spring | todo |
| 10 | Collection with empty silhouettes | Spring | todo |
| 11 | Insects, butterflies, frogs by sound | Summer–autumn | todo |
| 12 | Mushrooms (species only) | Summer–autumn | todo |
| 13 | Map of finds | Summer–autumn | todo |
| 14 | Seasonal quests | Summer–autumn | todo |

**Seasons:** Winter is Dec 2026 – Feb 2027; Spring is Mar – May 2027; Summer–autumn is Jun – Nov 2027.

**Winter order:** birds, then plants, then tracks, as the brief intends. Each sense comes in order of how much data and modelling already exist for it:

- **Listen** stands on BirdNET and large open recording collections.
- **Snap** stands on Pl@ntNet.
- **Tracks** has no model and no open dataset of central-European prints. Its feature table is compiled by hand from field guides, so it comes last.

If the snow is gone by the time Tracks ships, prints in mud and sand work the same way.

---

## Architecture overview

```
 Phone browser · installed PWA · works offline
 ──────────────────────────────────────────────────────────────────────────────────────
 LISTEN   mic ─► AudioWorklet ─┬─► live spectrogram on graph paper (canvas)
                               └─► 3 s windows, 32 kHz ─► Web Worker: BirdNET ─────┐
 SNAP     photo ─┬─► bark & bud key (offline) ─────────────────────────────────────┤
                 └─► queue ─► Pl@ntNet (when online) ──────────────────────────────┤
 TRACKS   photo + coin ─► measurements: length, toes, claws, X-test, gait ─────────┤
                                                                                   ▼
 Species pack ─────────── place-and-season prior ───────────────────────►  src/identify/
 Warsaw & central PL: names (uk/en/Latin), weekly                    prior × evidence
 presence, habitats, sensitivity, illustrations                      → calibrate
                                                                     → candidates + clues
                                                                       or "I don't know"
                                                                                   │
                                                                                   ▼
                                 Field journal: species pages · margin notes · collection
                                 IndexedDB + media blobs · export / import = the backup

 Service worker caches: app shell · fonts · species pack · illustrations · bird model
 ──────────────────────────────────────────────────────────────────────────────────────
 Network only when online and on explicit action (location coarsened, EXIF stripped):
 Pl@ntNet · iNaturalist (what's around, optional upload) · Open-Meteo (today's note)
```

**Core design principle:** every sense produces *evidence*, and one pure module turns evidence plus the place-and-season prior into an honest answer. Listen, Snap and Tracks differ only in how they gather evidence. Because the identifier is shared, its maths is tested once, the evaluation scripts run the same code as the app, and "one combined answer" (an idea for later) becomes a product of the evidence the module already has.

---

## Platform decision: an installable web app (ADR-001)

**Recommendation:** a client-only PWA built with **Vite + React + TypeScript** and `vite-plugin-pwa`.

- **Why client-only:** all the work happens on the phone: the mic, the camera, on-device bird ID and a local notebook. Server rendering (Next.js, Remix) would add a server and a hosting bill and help none of that. A static app on HTTPS is everything a PWA needs. HTTPS is required anyway for the mic and service workers.
- **Why React:** it has the largest ecosystem for what we need (workers, IndexedDB wrappers, i18n, testing). SvelteKit with its static adapter would also work, with smaller bundles but fewer ready-made pieces.
- **Proof that the core idea runs on the web:** BirdNET's own team ships a PWA, BirdNET Live, that runs BirdNET+ locally in the browser with ONNX Runtime Web. Stezhka's Spike B does the same (ADR-002).

**What the web can't do on an iPhone**, and how the plan handles each gap:

| Limitation | Consequence | Handling |
|---|---|---|
| No `navigator.vibrate` in iOS Safari | No haptic tap on iPhone | Haptic on Android only. The ink animation carries the moment on both. |
| iOS can clear storage of sites that aren't installed | A notebook could vanish | Nudge to install to the home screen, request persistent storage, keep export/import working |
| The mic stops when the screen locks or the user switches apps | Long sessions break | Screen Wake Lock while listening. Handle interruptions and resume cleanly. |
| No background recording | Dawn chorus needs the screen on | Say so up front. Dim the UI and keep a wake lock during the 10 minutes. |
| `AudioContext` starts suspended until a tap | Silent spectrogram | Start audio only from the Listen button's tap |

---

## Data and model sources

| What | Used for | Source | Access and licence |
|---|---|---|---|
| **Bird sound ID** (also frogs and insects) | Listen | BirdNET+ V3.0, BirdNET Live's 10K FP16 build (68 MB), on ONNX Runtime Web in a Web Worker | Free. Apache-2.0 with BirdNET's acceptable use policy: no harm to wildlife, care with sensitive locations, no implied endorsement. Credit it in the app. |
| **Bird place-and-week prior** | Listen priors; bird presence in the pack | BirdNET+ Geomodel V4.0 (10 MB), the same worker | Same as above |
| **Plant ID from photos** | Snap | Pl@ntNet identification API (organs: bark, leaf, flower, fruit, auto) | Free up to 500 identifications a day; API key; online only. Key handling is decided in ADR-004. |
| **Regional checklist and seasonality** | Plant and track priors, counts "around Warsaw", empty silhouettes | GBIF occurrence data for central Poland, aggregated by week (the geomodel covers birds and mammals) | Free; licence per dataset (CC0 / BY / BY-NC) |
| **Species names (en, uk)** | Everywhere | Birds: BirdNET's taxonomy (`common_name_uk`, also `_pl`). Others: Wikidata labels. All checked by hand. | Apache-2.0 / CC0 |
| **What people are seeing now** | "What's around this week" | iNaturalist API, species counts near a coarse location | Free reads. Uploads need OAuth (optional citizen science). |
| **Illustrations** | Species pages, silhouettes | Public-domain plates from the Biodiversity Heritage Library and Wikimedia Commons | Licence checked for each image |
| **Reference recordings** | Evaluation; Learn by ear | xeno-canto | Licence per recording. Check the current API key requirement. |
| **Track measurements** | Tracks key | Compiled by hand into `data/tracks/tracks.json`, each row quoting its sources: Woodland Trust, KORA, WWF Polska, Lasy Państwowe, Kampinos NP and Countryfile so far | Facts, with citations; no text or images reused |
| **Weather** | Today's note ("fresh snow last night") | Open-Meteo forecast API | Free, no key, non-commercial |
| **Sunrise and seasons** | Dawn chorus, priors | Computed on the device (`suncalc`) | — |

Every model, image and recording carries its licence, source and attribution in the species pack. The build fails without them, and the in-app credits page is generated from them.

### Canonical record (use from day one)

```ts
/** One find: a page in the field journal. */
interface Observation {
  id: string;
  kind: 'bird' | 'plant' | 'track';   // drives colour, icon and the collection filter
  observedAt: string;                  // UTC ISO-8601
  timeZone: string;                    // IANA zone at capture: the diary shows local time *there*
  place: { lat: number; lon: number; accuracyM: number } | null; // exact; coarsened before it leaves the device
  evidence: Evidence[];                // clips, photos, measurements, kept on the device
  identification: Identification;
  confirmedTaxonId: string | null;     // what the user settled on, if anything
  note: string | null;                 // the margin note, in the user's own words
  packVersion: string;                 // hash of the species pack behind the prior
  identifierVersion: string;           // e.g. "birdnet-3.0+cal-3", "plantnet-api+cal-1", "tracks-key-2"
}

type Identification =
  | { status: 'candidates'; candidates: Candidate[]; somethingElse: number } // probabilities + somethingElse = 1
  | { status: 'unknown'; whatWouldHelp: HelpHint[] };

interface Candidate {
  taxonId: string;          // key into the species pack
  probability: number;      // calibrated, after the place-and-season prior
  clues: Clue[];            // at least one
}

interface Clue {
  message: MessageKey;      // i18n key with values, e.g. clue.toesWithClaws { toes: 4 }
  evidence: EvidenceRef;    // the clip span, measurement or prior it came from
}
```

---

## Decisions (ADRs)

Write each one in `docs/ADR.md` as it is settled: the context, the decision, the alternatives and what would change our mind.

| ADR | Decision | Status |
|---|---|---|
| 001 | Installable PWA: Vite + React + TypeScript, client-only, no backend of our own | accepted |
| 002 | BirdNET+ V3.0 and Geomodel V4.0 on the device, ONNX Runtime Web in a Web Worker, audio at 32 kHz | proposed: desktop numbers in, phone go/no-go pending |
| 003 | Local-first storage: IndexedDB through Dexie, media as blobs, no accounts; export/import is the backup | proposed, pending Spike C on phones |
| 004 | Snap through Pl@ntNet with an offline queue; the user's own key, entered in the app and kept on the device, with the site allowed under "expose my API key" | accepted |
| 005 | Hosting: GitHub Pages, deployed by GitHub Actions. Cloudflare Pages caps files at 25 MiB, and the model is 68 MB. | proposed |
| 006 | Tracks: a measurement-driven scoring key over a hand-built feature table, not an image classifier. There is no open dataset of central-European tracks, and the measurements double as the clues. Species with no cited row count towards "something else". | proposed, written 2026-12-10 |
| 007 | Probabilities: prior × evidence, normalised with a "something else" share, calibrated on a held-out set, with thresholds for "I don't know" | accepted; thresholds provisional |
| 008 | Heading font for Cyrillic: Literata for Ukrainian headings, beside Fraunces | accepted |
| 009 | Listen: overlapping windows grouped into sound events, each split into singers by when each bird sang, one identification per singer, clues measured from its audio, the pack (not the geomodel) as the live prior | proposed |

---

# Winter (Dec 2026 – Feb 2027)

## Phase 0 — Setup and risk spikes

**Goal:** a deployed, installable empty shell with one verify command, plus answers to the two questions that could sink the web approach before anything is built on them.

**Setup**

- [x] `git init`; branch-per-change workflow from `CLAUDE.md`. `.gitignore` covers `node_modules`, `dist`, `.env`, `public/models/` and `.cache/`.
- [x] Vite + React + TypeScript (strict) + `vite-plugin-pwa`, with pnpm and pinned versions
  - TypeScript stays on 6.0 (typescript-eslint supports TypeScript below 6.1).
  - ESLint stays on 9 (jsx-a11y supports ESLint up to 9).
- [x] Linting and tests:
  - ESLint (typescript-eslint strict, jsx-a11y, react-hooks; boundaries: `fetch` only in `src/clients/`, and `src/identify/` pure)
  - Prettier
  - Vitest + fast-check
  - Playwright emulating Pixel 7 (Chromium, fake mic) and iPhone 15 (WebKit)
- [x] `pnpm verify` = typecheck + lint + format check + unit tests
- [x] GitHub Actions: `pnpm verify` and Playwright on every pull request (`.github/workflows/ci.yml`), green on GitHub since PR #11; CI fetches the models and fixtures, so Listen's end-to-end test runs there
- [x] Deploy the shell to HTTPS hosting (ADR-005); service worker with prompt-to-update
  - The prompt-to-update (`src/pwa/UpdatePrompt.tsx`), the manifest and icons, and `.github/workflows/deploy.yml`, which deploys every push to `main`.
  - Live at https://tomeelow.github.io/stezhka/ (the app works under any base path, `BASE_PATH`).
- [x] `docs/ADR.md` started: ADR-001 (accepted), ADR-002, ADR-003 and ADR-005 (proposed)
- [x] `.env.example`
- [ ] Register for Pl@ntNet and xeno-canto keys (needed in Phases 4–5). The xeno-canto key is in `.env` and works (the Listen evaluation used it); the Pl@ntNet key is the user's own, entered in the app (ADR-004)
- [x] Add the Fieldbook mockups link (design canvas) to the brief

**Spike tooling:** `/spikes/` has three pages, each producing a JSON report to paste into `docs/ADR.md`. Delete `src/spikes/` once ADR-002 and ADR-003 are decided.

**Spike A: the mic on real phones** (`/spikes/#mic`). It passes on desktop Chromium with a fake mic in the end-to-end test: full sample rate, resampled to 32 kHz, spectrogram drawing.

- [ ] Get raw PCM through an AudioWorklet with voice processing off, on iPhone Safari (installed and not) and Android Chrome
- [ ] Live spectrogram at 30 fps or more on a mid-range phone
- [ ] Find out what screen lock, app switching and an incoming call do, and whether Wake Lock holds in the installed iOS app
- [ ] Record the actual sample rate on each device

**Spike B: BirdNET in the browser** (`/spikes/#birdnet`)

- [ ] Load the model in a Web Worker and measure download size, cold start and inference time per 3 s window on a mid-range phone.
  - Desktop baseline is in ADR-002: 155 ms per window, 5% of real time.
  - BirdNET is now BirdNET+ V3.0 on ONNX Runtime Web at 32 kHz, not V2.4 on TF.js at 48 kHz.
- [x] Check whether BirdNET's location-and-week model can run in the browser. **Yes:** Geomodel V4.0 runs in the same worker in 6 ms. It scores the sample's North American species 0 for Warsaw, and its top 10 for Warsaw this week are real winter residents.
- [ ] Write a go/no-go into ADR-002 (proposed thresholds are there)

**Spike C: storage** (`/spikes/#storage`)

- [ ] Check `navigator.storage.persist()` and the quota on iOS (installed and not) and on Android
- [ ] Confirm the model can be cached for offline use. Desktop: `src/clients/models.ts` caches it after the SHA-256 check; the shell opens offline (end-to-end test).

**Done when:**

- The shell installs to the home screen on a real iPhone and a real Android phone and opens in airplane mode.
- `pnpm verify` and CI are green.
- All three spikes have written results, with go/no-go recorded in ADR-002 and ADR-003.

---

## Phase 1 — Foundations: notebook look, languages, storage, species pack

**Goal:** everything the three senses stand on.

### The notebook look

- [x] `src/ui/tokens.ts`: the brief's palette, type scale and spacing
  - Exposed as CSS variables; a test fails on raw hex colours anywhere else in `src/` (spikes excepted).
- [x] Darker text variants of sky blue and ochre (`#4C6B7E`, 4.8:1; `#8A5F19`, 4.8:1). Measured against paper: sky blue `#5B7F96` reaches 3.6:1 and ochre `#A8741F` 3.4:1, short of 4.5:1. Moss (5.1:1) and rust (5.2:1) pass.
- [x] Unit test: every text/background token pair reaches 4.5:1 on both paper colours
- [x] Lightness separation for discovery types. The mark rust is `#7A3A21` (text rust stays `#9C4A2A`); a test keeps every pair of discovery colours at 1.35:1 or more. Moss and rust have almost the same relative luminance (0.124 and 0.121), so shift one until all three types are distinct in a greyscale screenshot.
- [x] Self-hosted fonts with Cyrillic subsets: Inter and Caveat have them. Fraunces doesn't, so settle ADR-008. (Literata, accepted.)
- [x] A type specimen page in English and Ukrainian (`#/specimen`)
- [x] Drawn primitives (`src/ui/draw/`, seeded by each element's name):
  - seeded wobbly frame and button
  - watercolour wash (SVG filter)
  - ink line with draw-in
  - dashed style for "not yet found / uncertain"
  - graph paper
- [x] Icon family as uneven-stroke SVG line drawings: bird, leaf, paw print, notebook, map (plus collection)
- [x] `prefers-reduced-motion` switches off draw-ins and page turns (checked in Playwright)
- [x] Home screen: three senses, each one tap away. Each leads to a placeholder until its phase lands; touch targets are checked in Playwright.

### Languages

- [x] FormatJS (`react-intl`) with ICU messages; `en` and `uk` catalogues; language switch
  - `uk` must have every `en` key (compiler); a test checks both parse, take the same arguments and cover every plural category.
- [x] Tests for Ukrainian plurals (1 / 2–4 / 5+ / 11–14) and for locale-aware dates
  - Dates and times are written in the capture time zone, on a 24-hour clock, with `en-GB` forms ("7 December").

### Storage

- [x] Dexie schema v1: observations, media blobs, notes; forward-only migrations with tests
  - The margin note is the observation's `note` field, so v1 has two stores. A test fails if a version drops a store or skips a number.
  - `src/identify/types.ts` holds the plan's `Identification`, `Candidate` and `Clue` as zod schemas, with first drafts of `Evidence`, `EvidenceRef` and `HelpHint` for Phase 2 to settle.
- [x] Ask for persistent storage; gentle "install to home screen" nudge
  - Asked automatically in the installed app, after a restore, and from the Backup page. The nudge shows Chromium's install prompt, or Share → Add to Home Screen on iOS, until dismissed.
- [x] Export and import the whole notebook as one file (JSON + media)
  - Media inline as base64. Import validates every record, never overwrites or deletes a find already in the notebook, and writes nothing if anything fails.

### Species pack v1 (winter scope)

- [x] zod schema, shared by `scripts/build-pack` and the app's loader (`src/pack/schema.ts`)
- [x] `scripts/build-pack` for central Poland, covering:
  - resident and wintering birds
  - common trees (with bark and bud descriptions)
  - mammals and birds that leave tracks

  Each species gets uk/en/Latin names, weekly presence, habitat hints, a sensitivity flag and an illustration with its licence. For birds, the names come from BirdNET's taxonomy (`common_name_uk`) and the weekly presence from the geomodel.
  - Pack v1: 115 birds (geomodel winter mean ≥ 0.2 at one of five points around Warsaw, `src/config/region.ts`), 26 mammals and 26 trees; 17 sensitive species, agreed 2026-12-09 and pinned by a test.
  - The geomodel covers mammals too, so mammal presence comes from it instead of GBIF. Trees are present all year. GBIF stays the plan for plants beyond trees.
  - Names for mammals missing from BirdNET's taxonomy, and for trees, are picked by hand from Wikidata's labels and common names (P1843); the build checks every pick is among them (`pnpm fetch-names` refreshes the candidates).
  - Illustrations are Stezhka's own group sketches (CC0) until species plates arrive in Phase 3. Each sketch's hash is in the pack.
  - Habitat hints are tags (forest, park, water…), translated through i18n, not prose.
- [x] Validation report: missing Ukrainian names, missing licences, species without presence data. All must be zero.
- [x] Content hash as the pack version; credits page generated from the pack (`#/credits`). A test fails if `pack.json` was edited without rebuilding.

**Done when:**

- The home screen renders in English and Ukrainian on both real phones.
- The contrast test passes.
- Discovery types are distinct in greyscale.
- A fixture find survives closing the app, then an export and import into a fresh browser profile.
- Pack v1 validates with zero gaps.

---

## Phase 2 — Honest identification core

**Goal:** `src/identify/`, a pure TypeScript module that every sense feeds. This is the heart of the project, and the most heavily tested code in the repo.

- [x] Types: `Identification`, `Candidate`, `Clue`, `Evidence`, `EvidenceRef`, `HelpHint` (`src/identify/types.ts`, zod schemas the notebook import also checks)
- [x] Place-and-season prior from the pack (`prior.ts`, weeks on the find's local calendar in `week.ts`):
  - outside the region → *ruled out*, with the reason available to show
  - out of season → *unlikely*, down-weighted
- [x] Combine: weight ∝ calibrated evidence score × prior; normalise over the candidates plus "something else"
- [x] Calibration per identifier (temperature scaling, ADR-007). Parameters are fitted by the evaluation script and stored in `src/config/` with the hash of the evaluation set.
- [x] Decision rule and "what would help" hints, sketched below (`decide.ts`; each sense supplies its hints)
- [x] Display rounding: whole percents (largest remainder, summing to 100); candidates under the display floor fold into "something else"
- [x] Property tests:
  - probabilities and "something else" sum to 1
  - a ruled-out species never appears
  - every candidate has at least one clue with an evidence reference
  - below the thresholds the result is `unknown`
- [x] Evaluation harness `scripts/eval`: imports `src/identify/` and reports top-1, top-3, calibration error with a reliability plot, how often it answers, and accuracy when it does

```ts
function decide(scored: Scored[], cfg: DecisionConfig): Identification {
  const total = sum(scored.map((s) => s.weight)) + cfg.somethingElseWeight;
  const candidates = scored
    .map((s) => ({ taxonId: s.taxonId, probability: s.weight / total, clues: s.clues }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, cfg.maxCandidates);
  const somethingElse = 1 - sum(candidates.map((c) => c.probability));

  const top = candidates[0];
  if (!top || top.probability < cfg.minTopProbability || somethingElse > cfg.maxSomethingElse) {
    return { status: 'unknown', whatWouldHelp: hintsFor(scored) };
  }
  return { status: 'candidates', candidates, somethingElse };
}
```

**Done when:**

- The property tests pass.
- `scripts/eval` runs on a small fixture set and prints the evaluation table.
- The thresholds live in config, not in code.

---

## Phase 3 — Field journal and species pages

**Goal:** every find becomes a notebook page, before any sense produces real finds.

- [x] Species page (`#/find/<id>`):
  - a sketch
  - the name in the user's language with the Latin name in italic
  - how to recognise it (looks, song, tracks), set apart under "From the field guide, not from your find". Trees show their bark and buds; every species shows where to look and its months from the pack. **Open:** written descriptions for birds and mammals need a licensed source.
  - *the clues behind this identification*, each beside its evidence: a button that plays the clip's span, the photo, the measurement, or "place and season"
- [x] Margin notes in Caveat. Date, time and place are written in automatically. Place is a coarse named area, or a name the user gives it; exact coordinates are kept privately. Without a name the diary writes the 0.1° grid cell (`src/config/place.ts`); naming happens on the device, since a place-name lookup would send the location away. Schema v2 adds `placeName`, with a tested migration.
- [x] Journal (`#/journal`): finds in order, with a page-turn transition (View Transitions where supported, a plain fade elsewhere)
- [x] The user can confirm or change an identification (the candidates first, then every pack species the sense can find, searchable). Unconfirmed finds keep a dashed outline.
- [x] A new species in the collection (the species of every confirmed find) gets the ink draw-in, plus the haptic tap where supported

Until a sense saves real finds, the type specimen page adds a sample find from the test fixture.

**Done when:** a find built from a fixture identification can be saved, given a margin note, reopened and exported, in both languages and in airplane mode. Its page shows the clues together with the evidence they came from.

---

## Phase 4 — Listen: birds with the live spectrogram

**Goal:** the flagship. Hold up the phone, watch the sound drawn on graph paper, and see each bird's song circled and labelled by hand.

- [x] Capture: AudioWorklet with voice processing off; explicit resampling to 32 kHz; Wake Lock; handling for interruptions. `src/listen/session.ts` holds the screen awake (re-taken when the page shows again), pauses with a "carry on" button when the audio context is interrupted, stops cleanly when the track ends, and stops itself after 10 minutes so the recording fits in memory. Real-phone check pending.
- [x] Live spectrogram on graph paper: Canvas 2D, scrolling, frequency axis of about 0–12 kHz. Ink on a transparent canvas over the graph paper, scrolled by the recording's own clock so annotations stay on their song.
- [x] 3 s windows with overlap, sent to the BirdNET worker. Detections are aggregated over the session. Windows start every 1.5 s, one in flight at a time; a phone that falls behind skips the oldest waiting windows (counted in the log), and stopping hears out the tail. Windows with birdsong group into sound events of at most 15 s (`src/listen/events.ts`, ADR-009).
- [x] Clues measured from the audio: when, frequency band, number of phrases (energy onsets), repetition. They come from measurement, not from the species description. `src/listen/measure.ts`, in a worker: the band holding 90% of the song's energy, phrases by hysteresis on the band's energy, a steady beat when there are 3+ evenly spaced phrases; plus, per candidate, where it matched best and in how many windows. Clues shared by every candidate show once, as "What was measured".
- [x] Annotation: a circle sketched around the detected song with a handwritten label; tapping it opens the candidates and their clues. Seeded loop, dashed while the song goes on, inked in when it ends.
- [x] A list under the spectrogram grows as new species are heard
- [x] "A few more seconds of song" when the evidence is thin (and "a quieter moment" when nothing could be measured)
- [x] Save only the detection's clip to the journal. The whole session is saved only if the user asks. The clip is the event with 1 s either side, as 16-bit WAV; "Keep the whole recording" saves the session instead, with the clues pointing into it.
- [x] Model: fetched on first use with a progress bar, checksum verified, then cached for offline use. Only the audio model (69 MB): the live prior comes from the pack. ONNX Runtime's WebAssembly is put into the service worker's cache when the model loads.
- [x] Playwright end-to-end test: Chromium's fake mic plays a CC-licensed fixture recording, and the expected species appears. `e2e/listen.spec.ts` plays XC405033 (Great Tit, CC BY-NC-SA, fetched and SHA-pinned by `pnpm fetch-fixtures`, not committed), checks the circle, the list, the clues and the save; a second test hears it again offline after one online visit.
- [x] Evaluation set of winter birds from xeno-canto (central Europe, licences recorded); calibration fitted; evaluation table filled with and without the prior. `pnpm eval-set:listen` builds `data/eval/listen-winter.json` (5 recordings for each of the 40 commonest winter birds, no ND licences, scored exactly as Listen scores an event) and `pnpm eval` now prints a "without the prior" row. Built on 2026-12-10: 192 recordings of 39 species (no Wren, see the honesty table); temperature 1.09 fitted on one half and written to `src/config/calibration.ts`.

**Done when:**

- The end-to-end test passes.
- The evaluation table has the Listen rows.
- A session in a Warsaw park, run in airplane mode after the model is cached, is in the progress log with hits and misses.

---

## Phase 5 — Snap: trees from bark and buds

**Goal:** winter trees from bark and buds, honest about needing a signal for the photo model.

- [x] Capture with framing guidance: one part of the plant; the user picks the organ
- [x] Pl@ntNet call (ADR-004). Re-encoding the photo strips EXIF. A clear note says "this photo will be sent to Pl@ntNet".
- [ ] Buds have no organ type in Pl@ntNet, so test how it does on twigs with `auto` before relying on it
- [x] Offline: photos queue and are identified once the phone is back online; the journal page updates; the UI says it is waiting for signal
- [x] Results go through `src/identify/`: species absent from the region are ruled out (with the reason shown), and the rest are renormalised and calibrated
- [x] Bark-and-bud key: a few questions the user answers by looking (opposite or alternate buds, bud scales, bark smooth, furrowed or peeling). It works offline, and each answer becomes a real clue that updates the ranking.
- [x] Quota and error handling (500 a day)

**Done when:**

- A photo taken offline queues, then resolves once online.
- The key's answers measurably change the ranking.
- A field test of about 15 common Warsaw trees is in the progress log with hits and misses.

---

## Phase 6 — Tracks in the snow

**Goal:** the detective mode, fully offline, where the measurements are the clues. Prints in snow, mud and sand all work.

- [x] Capture: photo with a coin or a calibrated hand for scale. Five or more taps round the coin's edge fit an ellipse (`src/tracks/geometry.ts`, property-tested); a palm's width is measured once and kept on the device; "I measured it" takes a ruler's numbers instead.
  - The user taps the coin's edge (automatic circle detection can come later).
  - Coin diameters live in config.
  - Strong tilt (the coin shows as an ellipse) gets a warning.
- [x] Measure with pencil annotations (`src/app/Tracks.tsx`, an SVG layer in the photo's own pixels):
  - length and width lines labelled in cm ("5.5 cm")
  - tap to count toes
  - claw marks yes/no
  - an X-test overlay for the pads
- [ ] Optional trail photo when the answer is ambiguous: stride, straddle and gait pattern (walk, trot, bound, hop). The trail photo, gait (walking, trotting, groups of four), line, and a typed stride and trail width (straddle) are in. Straddle has sources for the red fox, wolf and moose (NPS's carnivore guide, Alberta Parks' Kananaskis booklet, both North American but the same species; the fox figures are for the Cascade subspecies). Their figures for the American marten, Canada lynx, snowshoe hare and American red squirrel aren't used: different species from ours. Still missing: a hop pattern (prints side by side, as hopping birds leave), which no cited row states yet.
- [ ] `data/tracks/`: a feature table with ranges and citations for about 30 species of central Poland. `data/tracks/tracks.json` has 28, each quoting its sources (Woodland Trust, KORA, WWF Polska, four Lasy Państwowe pages including the "Czyj to trop?" key, Kampinos NP's *Łoszak*, Countryfile, BioKIDS, Cornell IPM, and for trail widths the NPS and Alberta Parks). Still without a source: every bird but the pheasant and the pigeon (the sources found give bird prints' shape, not their size; BioKIDS' crow is the American crow, a different species from the hooded crow, so its size isn't borrowed); a "bird's foot?" question keeps their share honest meanwhile (ADR-006):
  - wild canids: red fox, raccoon dog, grey wolf
  - pets and domestic animals: domestic dog, domestic cat
  - lynx
  - deer: roe and red deer, plus moose (Kampinos)
  - wild boar, hare, red squirrel, beaver
  - mustelids: martens, badger, otter, polecat, stoat
  - small rodents
  - common birds: corvids, pigeons, pheasant, mallard, grey heron
- [x] Scorer: soft likelihood per feature (inside the range, at its edge, outside it), fed to `src/identify/` (ADR-006). A feature a row doesn't state is an even chance; species with no row join "something else".
- [x] "What would help" picks the measurement that best separates the leading candidates, e.g. "photograph the whole trail"
- [x] Tests (`src/tracks/score.test.ts`, `e2e/tracks.spec.ts`):
  - each species' reference print ranks in its top 3
  - fox/dog and the marten species come back split, not overconfident (the X-test tells fox from dog; no photographable feature in the sources tells the martens apart)
  - measurements outside every range give `unknown`
  - no scale gives no length clue

**Done when:**

- The tests pass.
- A field test on real prints (snow or mud) is written into the progress log, misses included.
- The tracks row of the evaluation table is filled in.

---

## Winter release

- [ ] Airplane-mode walkthrough of Listen, Tracks and the journal on both real phones
- [ ] Accessibility:
  - axe through Playwright: zero serious violations. Done in `e2e/a11y.spec.ts`: every page in English and Ukrainian, and a saved find's page, against WCAG 2.2 A/AA.
  - touch-target check: everything at least 44 px. Done: every page, and the Listen, Snap, Tracks and journal flows, through `e2e/targets.ts`.
  - manual VoiceOver and TalkBack pass
- [ ] Performance budget (numbers set in Phase 0):
  - first-load size: the home page shows within 500 KiB gzipped, checked in `e2e/budget.spec.ts`. Measured 425 KiB at the winter release, about half JS and half fonts. Phase 0 never set a number, so this one was set here.
  - time to interactive on a mid-range phone
  - the model loads only when Listen is first opened. Checked in `e2e/budget.spec.ts`: no other page requests anything under `models/`, and opening Listen fetches only the manifest until the user starts it.
- [x] Credits page complete; licences audited. The pack's and the track table's sources, BirdNET+, Pl@ntNet and the fonts are listed, and the build writes `licences.txt` with the licence of every npm package that lands in the app, its workers and its service worker (`scripts/lib/licences.ts`; it fails on a package with no licence). The minified bundle had kept none of their notices.
- [x] Notebook export and import tested across a schema migration: a notebook saved under version 1, upgraded, exports and imports whole, and a backup written before place names existed still imports (`src/notebook/backup.test.ts`)

**Done when:** every item above is ticked and logged.

---

# Spring (Mar – May 2027)

## Phase 7 — Spring pack; Listen becomes the main mode

- [x] Pack v2: spring migrants with arrival weeks ("a bird that only arrives in May is unlikely in December"). 91 migrants join: a bird is in when the geomodel's mean over its best four spring weeks reaches 0.3 (`src/config/region.ts`), so May arrivals (Golden Oriole, Red-backed Shrike, Marsh Warbler) are in and birds that only touch 0.2 in passing are not. Presence stays weekly, so out of season a migrant falls to the season floor with "rarely here now" (tested on the Golden Oriole in December and May). 206 birds in all
- [x] Overlapping singers: several circles at once; a session summary. An event splits into singers by when each bird sang (ADR-009): birds whose windows nest or mostly coincide are one sound, the rest get their own circle, span, clues and identification, without the other singers among their candidates. When listening stops, the heard list opens with "5 species, 14 songs in 12:30", and each species counts its songs. Unit-tested; a real morning with several singers is still to come (see Done when)
- [x] A spring evaluation set; recalibrate; update the evaluation table. `pnpm eval-set:listen spring` builds 200 xeno-canto recordings of the 40 birds most present at their spring peak (migrants included: Golden Oriole, Cuckoo, Blackcap, Great Reed Warbler). Both sets now score each recording as the app scores a singer: split, and the singer heard longest kept. Calibration refitted on winter and spring pooled (`pnpm eval <set> <set> --write`): T=1.07, same method, 182 held-out recordings. Spring: 59% top-1, answers 79% of the time, right 74% of those

**Done when:**

- The spring rows of the evaluation table are filled in.
- A morning session with several singers is in the log.

## Phase 8 — Snap: leaves and flowers

- [x] Leaf, flower and fruit organs; framing guidance for each. Built with Phase 5's capture: each part has its own framing line and goes to Pl@ntNet as its organ (buds as `auto`). The key now opens the questions for the part being photographed
- [x] Pack: common shrubs and wildflowers of central Poland. 14 shrubs and 40 wildflowers (`data/pack-sources/plants.ts`), each with Wikidata names in both languages and a place in the plant key; four with a name in only one language wait (fly honeysuckle, snowberry, unspotted lungwort, scentless mayweed). Shrubs stand all year; wildflowers carry no season yet (every week weighed alike, source `no-season`) until a cited flowering calendar arrives. New sketches for shrubs and flowers
- [x] The key grows leaf and flower questions. One plant key (ADR-004): what kind of plant, twig and bark, leaves (arrangement, shape, edge) and flowers (shape, petals, colour), in groups on the Snap page; all 26 trees answer the new questions, and the pack build requires every plant to say what kind it is and what its leaves are like. Tested: leaves narrow the trees in summer as buds do in winter, and the flower colour separates trees with the same leaves

**Done when:** a field test of about 20 plants in leaf or flower is in the log.

## Phase 9 — Dawn chorus recorder

- [ ] Sunrise computed on the device; the home screen notes tomorrow's sunrise (no push notifications)
- [ ] 10 minutes of recording in chunks written to storage, with Wake Lock; the screen must stay on, and the app says so
- [ ] Batch analysis in a worker afterwards: a timeline of who sang, when and how often, drawn in the notebook style

**Done when:** a real dawn recording produces a timeline that matches a manual listen-through for the dominant species.

## Phase 10 — Collection with empty silhouettes

- [ ] Collection filtered by birds, trees and tracks, with the count "23 of 140 species found around Warsaw" using correct Ukrainian plurals
- [ ] Empty silhouettes for nearby species not yet found: dashed outlines with a hint from the pack ("sings in May", "near rivers")

**Done when:** the collection works in both languages and offline.

---

# Summer–autumn (Jun – Nov 2027)

## Phase 11 — Insects, butterflies, frogs by sound

- [ ] Spike: how well BirdNET+ V3.0 does on Polish frogs and insects.
  - It already has 422 amphibian and 329 insect classes, including common toad, common frog, marsh frog, tree frog, field cricket and great green bush-cricket.
  - Choose another model only if accuracy is poor (that needs an ADR).
- [ ] Frogs by sound in Listen; butterflies through Snap
- [ ] Pack v3 with the new groups

## Phase 12 — Mushrooms (species only)

- [ ] **Safety first:**
  - the fungus schema has no edibility field
  - `build-pack` fails on edibility words in English and Ukrainian (and Polish if Polish names are added)
  - a test proves both checks

  This lands *before* the first fungus enters the pack.
- [ ] Mushroom results name the species only

## Phase 13 — Map of finds

- [ ] Personal atlas on the device. Choose a tile provider that respects the OpenStreetMap tile policy (needs an ADR).
- [ ] Exact locations of sensitive species, nests and dens appear only on the user's own map, never in anything shared

## Phase 14 — Seasonal quests

- [ ] Calm goals tied to the season ("find 5 kinds of tracks while the snow lasts", "hear the first spring songbirds"). Quests have no streaks, no badges and no nagging.

---

## Not yet scheduled

These are in the brief but not yet on its seasonal roadmap. Move one into a phase when its turn comes.

- **Today's note:** rule-based, from season, sunrise and Open-Meteo weather ("fresh snow last night"). Offline it falls back to a season-only note. It is small enough to slip into the winter release.
- **What's around this week:** iNaturalist species counts near a coarse location, cached for offline use.
- **Learn by ear:** a quiz built from the user's own recordings first, then xeno-canto references with their licences.
- **Citizen science:** optional iNaturalist upload. Needs OAuth; sensitive species get obscured geoprivacy; EXIF rules apply.
- **Polish names and interface.**

## Ideas for later (from the brief)

More signs (feathers, nests, gnawed cones); one combined answer (the shared identifier makes this natural); shared walks; learn mode.

---

## Evaluation: the honesty table

Fill this with real numbers from `scripts/eval` and field tests. Where an identifier fails matters as much as where it works. **Raw** rows are the model alone; **Stezhka** rows add the place-and-season prior and calibration, which shows what honesty adds.

| Identifier | Evaluation set | Top-1 | Top-3 | Calibration error | Answers given | Accuracy when answering | Where it fails |
|---|---|---|---|---|---|---|---|
| BirdNET raw (winter birds) | listen-winter, held-out half (98) | 66% | 79% | 17% | 100% | 66% | Its scores read as percentages are overconfident and it always answers |
| **Stezhka Listen (winter birds)** | listen-winter, held-out half (98), T=1.07, spring pack (206 birds) | 62% | 67% | 9% | 82% | 76% | Top-1 counts "I don't know" as a miss, so it sits below raw; what honesty buys is calibration (17% → 9%) and accuracy when it answers. Look-alike calls: Tree → House Sparrow (2 of 4), Common → Black-headed Gull, Caspian Gull → Greylag Goose or Mallard, Taiga → Greater White-fronted Goose, Grey Heron → Bittern. Migrants held at the season floor still compete in December: a Collared Dove goes to the Barn Swallow and a Sparrowhawk to the Chiffchaff, which the geomodel keeps at about 0.1 in winter. Quiet or distant birds (Blue Tit, Blackbird, Sparrowhawk, the Wren) get "I don't know" |
| Stezhka Listen, without the prior (winter) | same | 58% | 61% | 19% | 74% | 78% | The place-and-season prior adds 4 points of top-1 and halves the calibration error |
| BirdNET raw (spring birds) | listen-spring, held-out half (104) | 64% | 76% | 21% | 100% | 64% | Overconfident: a May chorus gives several birds above 0.9 in the same recording |
| **Stezhka Listen (spring birds)** | listen-spring, held-out half (104), T=1.07 | 59% | 63% | 11% | 79% | 74% | Dawn choruses: a recording made for one bird is often longest about another (Woodpigeon → Chaffinch twice, Nuthatch and Starling → Chaffinch, Skylark → Willow Warbler, Hooded Crow → Skylark). Song look-alikes: Blackcap → Blackbird, White → Yellow Wagtail, Song Thrush → Coal Tit. Common Buzzard and Marsh Harrier calls are mostly missed. A clear Blackcap, Great Reed Warbler, Golden Oriole or Pheasant can still get "I don't know" when another singer at 0.9 shares the recording |
| Stezhka Listen, without the prior (spring) | same | 52% | 55% | 14% | 69% | 75% | The prior adds 7 points of top-1 |
| Pl@ntNet raw (bark and buds) | — | — | — | — | — | — | — |
| **Stezhka Snap (bark and buds)** | — | — | — | — | — | — | — |
| **Stezhka Tracks** | — (no field set yet) | — | — | — | — | — | 9 birds still lack a cited row. With "not a bird's foot" answered, a fox, roe or boar print gets an answer (≈50%, 54%, 42%); dog, hare, moose and badger prints stay "I don't know"; unanswered, every print does |

Run `pnpm eval data/eval/<set>.json`. `data/eval/listen-fixture.json` is synthetic: it tests the harness, and its numbers belong nowhere in this table.

---

## Common pitfalls

**Browser voice processing on the mic.** Echo cancellation, noise suppression and auto-gain are on by default and erase birdsong. Turn all three off explicitly.

**Sample-rate mismatch.** Phones run `AudioContext` at 44.1 or 48 kHz, but BirdNET+ wants 32 kHz. Resample with a low-pass (`StreamResampler`), test with a known tone, and flush the tail so a recording's last window isn't lost.

**Raw scores shown as percentages.** BirdNET's sigmoids don't sum to 1, and Pl@ntNet scores aren't calibrated. A percentage on screen has been through the prior, normalisation and calibration.

**Clues copied from the species description.** "Why we think so" becomes fiction. A clue points at evidence from this recording or photo.

**Silent season filtering.** Out of season means *unlikely, and here is why*. Only out of range means *ruled out*.

**iOS storage eviction.** Data of sites that aren't installed can be cleared after days without use. Install to the home screen, request persistence, and keep export working.

**Re-randomised wobble.** Without a seed, every drawn frame shimmers on each re-render.

**Fraunces has no Cyrillic.** Ukrainian headings quietly fall back to a system font unless a Cyrillic fallback is set.

**Ukrainian plurals.** "1 вид, 2 види, 5 видів": string concatenation gets this wrong. Use ICU plural rules.

**A secret in a `VITE_` variable.** It ships in the bundle for anyone to read.

**Tilted track photos.** Scale from a coin is wrong unless the camera is overhead. Detect the ellipse and warn.

**The model on mobile data.** Tens of megabytes on first load is hostile. Load it when Listen first opens, show progress, verify the checksum and cache it.

**A stale app after a deploy.** A service worker serving an old shell confuses everyone. Prompt to update and version the caches.

---

## Tech stack summary

| Layer | Tool | Why |
|---|---|---|
| App | Vite + React + TypeScript (strict) | Client-only SPA; fast builds; largest ecosystem |
| PWA | `vite-plugin-pwa` (Workbox) | Precache the shell, fonts and pack; cache the model at runtime; prompt to update |
| Audio | Web Audio: `getUserMedia`, AudioWorklet, AnalyserNode | Raw PCM and FFT without a library |
| Bird ID | BirdNET+ V3.0 + Geomodel V4.0 on ONNX Runtime Web (WebAssembly) in a Web Worker | On the device and offline, already proven in BirdNET Live |
| Plant ID | Pl@ntNet API | Bark, leaf, flower and fruit organs; free tier of 500 a day |
| Drawing | SVG (frames, icons, washes via filters) + Canvas 2D (spectrogram) | Platform first; seeded jitter for the wobble |
| Storage | IndexedDB through Dexie | Versioned schema, migrations, blobs |
| Data schema | zod | One schema for the pack build and the app loader |
| i18n | FormatJS (`react-intl`), ICU messages | Ukrainian plural rules; locale-aware dates |
| Sun | `suncalc` | Sunrise on the device, offline |
| Tests | Vitest + fast-check; Playwright | Property tests for the identifier; end-to-end tests with a fake mic |
| Lint and format | ESLint (typescript-eslint, jsx-a11y, import boundaries) + Prettier | Boundaries enforced, accessibility linted |
| Package manager | pnpm 12 | Fast, strict, lockfile; build scripts need explicit approval |
| Runtime for scripts | Node 26 | Runs the TypeScript scripts directly, without a build step |
| Hosting | GitHub Pages, deployed by GitHub Actions | Free static HTTPS that takes the 68 MB model |
| CI | GitHub Actions | `pnpm verify` and Playwright on every pull request |

---

## Progress log

| Date | What landed | Branch / PR |
|---|---|---|
| 2026-12-08 | Product brief, `CLAUDE.md` and this plan written; web stack recommended (ADR-001 proposed) | — |
| 2026-12-08 | Winter order set back to the brief's: Listen → Snap → Tracks (least data last); Fieldbook mockups linked | — |
| 2026-12-08 | Phase 0 code: PWA shell with lint, format, unit and end-to-end tests, CI and deploy workflows; streaming 32 kHz resampler; BirdNET+ V3.0 and geomodel worker; checked model cache; three spike pages. The spikes pass on desktop Chromium. Deploy and phone runs are next. | — |
| 2026-12-09 | Languages: `react-intl` with `en` and `uk` catalogues, a language switch, tested Ukrainian plurals and diary dates in the capture time zone | `feat/i18n` |
| 2026-12-09 | Notebook look: tokens with contrast and lightness tests, self-hosted fonts (ADR-008: Literata), seeded drawn primitives, icon family, type specimen, home screen with the three senses | `feat/notebook-look` |
| 2026-12-09 | Storage: Dexie schema v1 with forward-only migrations, persistent storage and install nudge, whole-notebook export and import (a fixture find survives closing and moves to a fresh profile in Chromium) | `feat/notebook-storage` |
| 2026-12-09 | Species pack v1: 115 birds, 26 mammals, 26 trees with names from BirdNET's taxonomy and Wikidata, geomodel presence, habitats, sensitivity, group sketches; zero gaps; generated credits page | `feat/species-pack` |
| 2026-12-09 | Identification core: place-and-season prior, temperature calibration, decision rule with "I don't know", whole-percent display, property tests; `pnpm eval` prints the honesty table on a synthetic fixture set and refuses to calibrate on it (ADR-007 accepted) | `feat/identify-core` |
| 2026-12-09 | Listen: live spectrogram on graph paper, overlapping windows into sound events, clues measured from the song (band, phrases, beat, where it matched), sketched annotations, a growing list, a sheet with the clues and save (clip or whole recording); model on first use with progress; wake lock and interruptions. End-to-end test hears a Great Tit through Chromium's fake mic, online and offline. Evaluation waits on the xeno-canto key; field session pending | `feat/listen` |
| 2026-12-09 | Field journal: find pages with clues beside their evidence, margin note and place name, confirm or change, journal with page turns, new-species ink and tap. Done when holds in Chromium end-to-end (offline, both languages, export); real-phone check pending. Bird and mammal descriptions wait for a licensed source | `feat/field-journal` |
| 2026-12-09 | Snap: photo with framing guidance per part, re-encoded without EXIF and sent to Pl@ntNet with the user's own key (kept on the device, ADR-004); an offline queue (notebook v3) that resolves when back online; a winter tree key whose answers are saved as evidence and weigh the ranking as a likelihood (ADR-007), offline too; quota and refusals said on the find page. End-to-end test in Chromium with a mocked Pl@ntNet: offline queue, EXIF gone, the key turning Norway Maple into Sycamore. Bud photos with `auto` and the 15-tree field test pending | `feat/snap` |
| 2026-12-10 | Listen evaluation: `pnpm eval-set:listen` built 192 xeno-canto recordings of 39 winter birds; calibration fitted (T=1.09); honesty table filled with and without the prior: 66% top-1, answers 83% of the time and is right 80% of those; misses listed | `feat/listen-eval` |
| 2026-12-10 | Tracks: print photo with scale from a coin (fitted ellipse, tilt warning), a palm or a ruler; pencil length and width lines in cm, toe taps, an X overlay; claws, X-test, gait, line and stride; a cited table of 18 species' prints; a soft-likelihood scorer through `identify()` that counts species without a row as "something else" (ADR-006); "what would help" picks the telling feature; "I don't know" pages now list the evidence recorded. Missing rows (dog first) and the field test pending | `feat/tracks` |
| 2026-12-10 | Tracks table, edition 2: cited rows for domestic dog, raccoon dog, moose, beaver, stone marten, polecat and pheasant (State Forests' "Czyj to trop?" key, Kampinos NP's *Łoszak*, Countryfile); fox gains its X-test and stride. The fox/dog and marten split tests replace their `todo`s. Then raccoon and brown rat (BioKIDS, Cornell IPM), and a "bird's foot?" question that weighs every species by its pack group, so the 10 birds without rows stop holding mammal prints at "I don't know" (ADR-006). A find page now shows a photo no clue points at (a measured print's), in its true proportions | `feat/tracks-more-rows` |
| 2026-12-10 | Tracks table, edition 3: the rock dove's length from BioKIDS' bird key ("a little over 2 inches"), the same species as America's pigeon. 9 birds still have no size from any source found; a test checks a 5 cm bird's print ranks the pigeon first | `feat/tracks-pigeon-row` |
| 2026-12-10 | axe through Playwright (`@axe-core/playwright`, dev only): no serious or critical WCAG 2.2 A/AA violation on any page in either language, nor on a find page. A check with an unlabelled button and an image without alt confirmed it catches them. The manual VoiceOver and TalkBack pass remains | `feat/a11y-axe` |
| 2026-12-10 | Backup across a schema migration: a version-1 notebook, upgraded, exports and imports whole, and a pre-place-name backup file imports with no place name. Every field added since the first backup format is optional or defaulted, so old files stay readable; removing `placeName`'s default fails the test | `test/backup-across-migration` |
| 2026-12-10 | Performance budget, the parts a desktop can check: the home page shows within 500 KiB gzipped (425 measured), and the bird model is never requested outside Listen, where only its manifest loads until asked. The 95 KiB `spectrogram-*.js` chunk preloaded on home is React DOM, zod and the mic setup shared with the spikes page; only its name is misleading. Time to interactive waits on a phone | `test/performance-budget` |
| 2026-12-10 | Licence audit: the deployed bundle carried no licence notice for React, react-intl, Dexie, zod, Workbox or ONNX Runtime Web. The build now collects every package it bundles and writes their licences to `licences.txt` (22 packages, fonts included; ONNX Runtime Web publishes only a banner, which is used), precached and linked from Credits. Pl@ntNet joins the credits. An e2e test checks the service worker's Workbox modules against the list | `feat/credits-licences` |
| 2026-12-10 | Phase 0 housekeeping: CI and the deploy with its update prompt ticked, both having run green on GitHub for every PR since #11 | `docs/tick-ci-and-deploy` |
| 2026-12-10 | Tracks table, edition 4: trail width (straddle) as a typed measurement beside the stride, scored like the other sizes and offered in "what would help" through the whole-trail hint. Cited for red fox (5.7–16 cm), wolf (12.5–23 cm) and moose (23–26 cm) from NPS and Alberta Parks; a test checks a trail's width moves a 10 cm print between fox and wolf | `feat/tracks-straddle` |
| 2026-12-10 | Pack v2: 91 spring migrants (206 birds), chosen by the geomodel's best four spring weeks. The winter evaluation on the bigger pack drops from 66% to 62% top-1 and 83% to 80% answered: the newcomers compete in December at the season floor, turning a Collared Dove and two Sparrowhawks into "I don't know" and a third Sparrowhawk into a Chiffchaff. Thresholds and the prior unchanged | `feat/spring-pack` |
| 2026-12-10 | Overlapping singers: events split by when each bird sang (nesting or Jaccard ≥ 0.5 keeps one sound together), one circle and identification per singer, a second singer's name written under its circle; a session summary with species and song counts in both languages. Property-tested over random events; the e2e test checks the summary after the Great Tit fixture | `feat/listen-singers` |
| 2026-12-10 | Spring evaluation: 200 recordings of 40 spring birds; both sets rescored per singer; the Wren and Reed Bunting found under xeno-canto's genus; calibration refitted on both seasons (T=1.09 → 1.07, numbers unchanged). Spring 59% top-1, 79% answered, 74% right when answering; winter 62%, 82%, 76%. Dawn choruses are the main spring failure. xeno-canto's odd 502 is retried | `feat/listen-spring-eval` |
| 2026-12-10 | Sensitive list: 14 spring breeders added (Black Stork, Lesser Spotted Eagle, Osprey, Black Kite, Honey Buzzard, Montagu's Harrier, Corncrake, Bittern, Night Heron, Black-tailed Godwit, Curlew, Little Tern, Bee-eater, Hoopoe), 31 in all; agreed with the user | `feat/sensitive-spring-breeders` |
| 2026-12-10 | Plant key: the winter tree key becomes one key for every plant, with what kind of plant it is plus leaf and flower questions, grouped on the Snap page and opened by the part photographed. All 26 trees answer them; a plant that doesn't say what it is or what its leaves are like fails the build. Identifier version `plant-key-2` | `feat/plant-key` |
| 2026-12-10 | Plant pack: 14 shrubs and 40 wildflowers of central Poland join (pack 258 → 312 species), named from Wikidata, each placed in the plant key; wildflowers weigh every week alike until a flowering calendar is cited. The key now finds Sweet Woodruff from whorled leaves and four petals, and leaves Elder level with the horse chestnut until the flower's shape is given | `feat/plant-pack` |
