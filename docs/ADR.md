# Architecture decisions

Each record states its context, the decision, the alternatives and what would change our mind. Statuses: `proposed` · `accepted` · `superseded`. The list of decisions still to come is in [`implementation_plan.md`](implementation_plan.md#decisions-adrs).

---

## ADR-001 — An installable web app, client-only

**Status:** accepted (2026-12-08)

**Context.** The first goal is a web app, used mostly on phones. Everything Stezhka does happens on the phone: the mic, the camera, on-device identification, a local notebook.

**Decision.** A client-only PWA: Vite + React + TypeScript (strict), `vite-plugin-pwa` for the service worker and manifest, pnpm, Node 26. There is no backend of our own.

**Alternatives.**
- **Next.js or Remix:** server rendering adds a server and helps nothing offline.
- **SvelteKit with its static adapter:** viable, with smaller bundles but fewer ready-made pieces.
- **Native app or Expo:** set aside, because the user chose web first.

**What would change our mind.** A spike showing that the web can't record usable audio on iPhone (Spike A), or that iOS keeps clearing an installed app's storage (Spike C).

**Known gaps on iPhone:** no vibration API, storage eviction for sites that aren't installed, the mic stops on screen lock, no background recording. See the table in the plan.

---

## ADR-002 — BirdNET+ on the device, with ONNX Runtime Web in a worker

**Status:** proposed. Desktop numbers are in; the go/no-go waits for real phones.

**Context.** Listen must work with no signal, so bird ID runs on the device. The plan assumed BirdNET V2.4 on TensorFlow.js at 48 kHz. That is out of date: BirdNET's own web app, BirdNET Live ([birdnet-team/real-time-pwa](https://github.com/birdnet-team/real-time-pwa)), moved to **BirdNET+ V3.0**, an ONNX model run by ONNX Runtime Web. It also uses the **BirdNET+ Geomodel V4.0**, which scores how likely each species is at a place and week.

**Decision.** Use the same models, pinned by URL and SHA-256 in `scripts/fetch-models.ts`, the same files and hashes BirdNET Live pins:

| | Audio model | Geomodel |
|---|---|---|
| File | BirdNET+ V3.0 Global 10K FP16 (BirdNET Live build) | BirdNET+ Geomodel V4.0 Global 17K INT8 |
| Size | 68.1 MB | 9.9 MB |
| Input | 3 s of mono audio at **32 kHz**: `[1, 96000]` | `[lat, lon, week]`, where week is 1–48 (4 per month) |
| Output | 10,064 per-class scores, multi-label: 8,984 birds, 422 amphibians, 329 insects, 313 mammals and 16 sound classes | 17,612 occurrence scores; 10,048 map to audio labels |
| Licence | Apache-2.0, with BirdNET's acceptable use policy | Same |

Both run in one Web Worker (`src/listen/birdnet.worker.ts`) on the WebAssembly backend with one thread. Multi-threading would need cross-origin isolation headers. The page fetches the bytes through `src/clients/models.ts`, which checks each file's SHA-256 and caches it for offline use.

**The licence fits.** The acceptable use policy forbids using BirdNET to harm wildlife, and asks for care when publishing sensitive species' locations; our safety rules already require both. It also asks derived apps not to use the BirdNET name or branding in a way that implies endorsement. Stezhka credits BirdNET and doesn't brand itself with it.

**Evidence so far.** Desktop baseline: Apple Silicon Mac, headless Chromium 159 emulating a Pixel 7 (emulation doesn't slow the CPU), 2026-12-08.

| Measure | Result |
|---|---|
| Session start, audio model | 562 ms |
| Session start, geomodel | 25 ms |
| Cold start in total | about 610 ms |
| Inference per 3 s window | 155 ms median, 162 ms p95 (5% of real time) |
| Geomodel run | 6 ms |
| Sample soundscape (2 min, 40 windows) | 6 species found: Black-capped Chickadee, Dark-eyed Junco, House Finch, Blue Jay, Northern Cardinal, American Goldfinch |
| Geomodel score in Warsaw, week 46, for each of those | **0**: all North American, so the place prior rules every one out |
| Geomodel top 10, Warsaw, week 46 | Great Tit, Eurasian Blue Tit, Mallard, Northern Raven, Eurasian Magpie, Eurasian Jay, Common Buzzard, Mute Swan, Great Spotted Woodpecker, Hooded Crow: a plausible Warsaw winter |

**Go/no-go on phones (proposed thresholds).**
- **Go** if a mid-range phone takes at most 1,000 ms per 3 s window (median), and starting from the cache takes at most 5 s, on both iPhone Safari and Android Chrome.
- **Otherwise** analyse less often (BirdNET Live drops to as little as one window every 10 s), or try the WebGPU backend, before giving up on the device.

| Device | Browser | Installed | Download | Cold start | ms per window (median / p95) | Share of real time |
|---|---|---|---|---|---|---|
| | | | | | | |

**Consequences.**
- Resampling targets **32 kHz**, not 48 kHz.
- The first Listen downloads about 93 MB: the model, the geomodel and ONNX Runtime's WebAssembly.
- Bird priors can come from the geomodel instead of GBIF.
- Phase 11 (frogs, insects) may need no second model.

---

## ADR-003 — Local-first storage, with export as the backup

**Status:** proposed; waits on Spike C on real phones.

**Context.** The notebook must survive without a server or an account, and iOS can clear storage for sites that aren't installed.

**Decision.** Records go in IndexedDB through Dexie, with media as blobs. The app asks for persistent storage. Export and import of the whole notebook is the backup. There are no accounts.

**Evidence so far.** Desktop Chromium: a 1 MiB blob round-trips through IndexedDB (end-to-end test). Playwright's WebKit can't store Blobs in IndexedDB: its contexts behave like private browsing, as Safari's private mode does. Import reports that as a storage failure and writes nothing. The phone runs below decide whether real Safari keeps media as Blobs; if not, store media as ArrayBuffers instead. Phones:

| Device | Browser | Installed | `persist()` granted | Quota | Blob round trip | Model still cached next day |
|---|---|---|---|---|---|---|
| | | | | | | |

**What would change our mind.** If an installed iPhone app loses data, add an optional sync target, and accept that this means a backend.

---

## ADR-004 — Snap through Pl@ntNet, with the user's own key and an offline queue

**Status:** accepted (2026-12-09)

**Context.** Pl@ntNet's identification API names plants from photos, free up to 500 identifications a day, but needs an API key and a signal. A `VITE_` variable would compile the key into the public bundle, and the project allows at most one tiny function of its own. Stezhka has one user for now.

**Decision.**
- **Key:** the user pastes their own key on the Snap page. It lives in this device's `localStorage`, never in the bundle, the repository or a notebook backup. Pl@ntNet answers browsers only from origins allowed under "expose my API key" in the user's account, so the deployed address (and `http://localhost:4173` for previews) must be listed there.
- **Photo:** redrawn on a canvas and re-encoded as JPEG (long side 1600 px), so EXIF, including the place, never leaves the device. The Snap page says the photo will be sent to Pl@ntNet before the button that sends it.
- **Queue:** a saved photo goes into a `pending` store (notebook schema v3, additive). It is asked when the app starts, when the phone comes back online, and on "Try now". An answer replaces the find's identification and leaves the queue in one transaction. Offline, a refused key and a refused site stop the run; a server error waits 5 minutes, the daily quota an hour.
- **Scoring:** Pl@ntNet's results go through `src/identify/` like every sense: species outside the pack are ruled out with the reason, the rest are calibrated (`CALIBRATION.snap`, identity until an evaluation set exists) and weighted by the winter tree key (ADR-007).
- Bud photos go as organ `auto`: Pl@ntNet has no bud organ.
- **The plant key (2026-12-10, Phase 8):** the winter tree key grew into one key for every plant. It asks what kind of plant it is (tree, shrub or soft-stemmed), then twig and bark, leaves (arrangement, shape, edge) and flowers (shape, petals, colour), in groups the Snap page opens by the part being photographed. A question a species doesn't list still says nothing about it. So that silence can't win, every plant must answer the kind-of-plant and leaf-shape questions, and the pack build refuses one that doesn't. Flower questions stay silent for trees without showy flowers apart from catkins, so the shape of a flower alone can leave ash and box elder level with the horse chestnut; their colour separates them. Finds record `plant-key-2` as the identifier version.
- **Shrubs and wildflowers (2026-12-10):** the pack's plants grow from trees to shrubs and wildflowers, all in the plant key. A shrub stands all year like a tree. A wildflower has no cited season yet, so every week weighs alike (source `no-season`): a flower in December is not marked unusual. That is a known gap in "place and season in every answer", closed when a cited flowering calendar arrives.

**Alternatives.** A one-function proxy holding the key (needed once other people use the app; Cloudflare Workers or a Pages Function, with rate limits per user); `VITE_` in the bundle (publishes the key).

**What would change our mind.** Anyone but the owner using the app, or Pl@ntNet changing its browser access.

---

## ADR-005 — Hosting on GitHub Pages

**Status:** proposed (replaces Cloudflare Pages in the plan).

**Context.** The site must serve a 68 MB model file over HTTPS, which the mic and the service worker both require. Cloudflare Pages caps files at 25 MiB.

**Decision.** GitHub Pages, built and deployed by `.github/workflows/deploy.yml` on every push to `main`, models included. This is how BirdNET Live ships the same model. The app works under any base path (`BASE_PATH`), because a project site lives under `/<repository>/`.

**Consequences.**
- Pages is free for public repositories; a private one needs a paid GitHub plan.
- If ADR-004 needs a proxy for the Pl@ntNet key, that becomes a separate tiny function, decided in Phase 5.

**What would change our mind.** Bandwidth limits, or a need for custom response headers (for example cross-origin isolation for multi-threaded inference).

---

## ADR-006 — Tracks: a scoring key over a cited table of prints

**Status:** proposed (2026-12-10); the table covers 28 of the 37 species Tracks may meet (edition 4, which adds trail widths).

**Context.** There is no open model or dataset of central-European prints, and a print's measurements are what a tracker reasons from anyway, so they can be the clues as well as the score.

**Decision.**
- **The table**, `data/tracks/tracks.json`, holds one row per species: spans in mm for length, width and stride, the toe marks counted (usual and occasional), whether claws show, the X-test, and the trail's gait and line. Every row quotes its sources word for word; a zod schema (`src/tracks/schema.ts`) refuses a row without a citation or citing an unlisted source, and the credits page lists the sources. Where sources differ, the span covers them all. A source's single figure ("around 5 cm") counts as about that much (±10%).
- **Scale** comes only from something of known size: taps round a coin's edge (a least-squares ellipse; its major axis is the true diameter, and an outline rounder than 0.85 warns of tilt), a line across the user's palm (its width measured once and kept on the device), or the user's own ruler. Without one there is no size and no size clue.
- **Scoring** (`src/tracks/score.ts`, pure and lint-guarded): each measured feature gives a soft likelihood against a species' row: 1 inside the span, falling to 0.3 within 15% past a bound, 0.02 beyond. Toes, claws, the X-test, gait and line give 1 when they fit and `misread` when they don't. A feature a row leaves out is an even chance (0.5) and gives no clue. Every species starts at the same raw score; the product of its likelihoods goes through `identify()` with the place-and-season prior, as Snap's key does (ADR-007).
- **Species with no row** still count. Their prior weight, times 0.3, joins "something else", so a fox-sized print can't read as a confident fox while the dog, the commonest print in a park, has no cited row. The screen names them.
- **A bird's foot** (thin toe lines, no pads or hooves) is the first question. It is the one thing known about a species without a row: its group in the pack. The answer weighs every species, with a row or without, at 1 when it fits and `misread` when it doesn't, so "not a bird" takes most of the birds' share out of "something else". Added because the sources found give bird prints' shape but not their size, and the birds without rows (10 then, 9 now) otherwise kept every mammal print at "I don't know".
- **What would help** picks the unmeasured feature that tells the leading candidates apart (two hooves or four marks for deer against boar), after asking for a scale, and the whole trail otherwise.

**Consequences.** With the foot answered, a well-measured fox, roe deer or boar print gets an answer (about 50%, 54% and 42%, with 40–46% left to "something else"); a dog, a hare, a moose or a badger print still comes back "I don't know", with what fits so far listed beside it. Unanswered, every print is "I don't know": the key can't rule the birds out. Until they have rows, a bird print is "I don't know" too, except a pheasant-sized one. The 0.3 for species with no row is a guess no evaluation backs yet.

**Alternatives.** An image classifier (no training data, and its reasons wouldn't be measurements); dropping species with no row (silently overconfident); a hard key that eliminates on one mismatch (a smudged toe would remove the right animal).

**What would change our mind.** A field evaluation showing the soft likelihoods are too sharp or too flat; enough rows that the species with no row are rare enough to drop from "something else"; a licensed track dataset large enough to learn from.

---

## ADR-007 — Probabilities: prior × calibrated evidence, with "something else" and "I don't know"

**Status:** accepted (2026-12-09); thresholds provisional until the first real evaluation in Phase 4.

**Context.** Identifier scores aren't probabilities: BirdNET's are per-species sigmoids that don't sum to 1, Pl@ntNet's are uncalibrated, and the Tracks key will produce match scores. The app must show percentages that mean something, rule out species that don't live here, down-weight those out of season, and say "I don't know" when the evidence is thin.

**Decision.** One scorer, `src/identify/`, used by the app and by `scripts/eval`:
1. **Calibrate** each raw score by temperature scaling of its logit, one temperature per identifier, fitted on half of a real evaluation set and stored with the set's hash in `src/config/calibration.ts` (`pnpm eval <set> --write`, which refuses synthetic sets).
2. **Prior** from the pack: a species not in the regional pack is ruled out and listed as such; otherwise its weight is multiplied by its presence that week (the pack's 48-week year, on the local calendar of the find), floored at `minSeasonWeight` so out of season is unlikely, never impossible. Every candidate carries the season clue.
3. **Normalise** over the candidates plus a fixed "something else" weight, keep the top `maxCandidates`, and fold anything below `displayFloor` into "something else".
4. **Decide:** below `minTopProbability`, or above `maxSomethingElse`, the answer is `unknown` with the sense's hints.
5. **Display** whole percents by largest remainder, so the shown numbers sum to 100.

**The user's own observations** (2026-12-09, Snap). Answers in a key ("buds in opposite pairs") are evidence of their own type (`observation`), saved with the find. They enter as a likelihood multiplied after calibration and the prior: 1 when every answer fits a species, times `misread` (0.1, `src/config/snap.ts`) for each that doesn't. A misread answer therefore costs a species, never removes it. Without a photo verdict, every pack tree starts at the same raw score and only the answers move them. Property tests check that a likelihood of 1 changes nothing and that a lower one never raises a species' share.

All numbers live in `src/config/identify.ts`. `scripts/eval` reports top-1, top-3, expected calibration error with a reliability plot, how often it answers, and accuracy when it does, measured on the half not used for fitting, beside the raw identifier.

**Alternatives.** Isotonic regression (more flexible, needs far more data than a first evaluation set has); softmax over BirdNET's logits (assumes exactly one species is singing); dropping out-of-season species (hides the reason, which the honesty rule forbids).

**Known limit.** The winter pack lists only winter birds, so a summer visitor heard early (a Song Thrush in February) is ruled out as "not in the region" rather than down-weighted. The spring pack (Phase 7) widens the list to the whole year; until then the reason shown should say "not expected around here now".

**What would change our mind.** A reliability plot that temperature scaling can't straighten (then isotonic, once the set is large enough), or a "something else" weight that has to differ by habitat or hour.

---

## ADR-008 — Literata for Ukrainian headings

**Status:** accepted (2026-12-09)

**Context.** The brief sets headings in Fraunces, which ships Latin, Latin Extended and Vietnamese only. Ukrainian headings would otherwise fall back to whatever serif the phone has.

**Decision.** Ukrainian headings (`:lang(uk)`) are set wholly in **Literata**, a book serif with Cyrillic and a variable optical-size axis like Fraunces'. English headings stay in Fraunces, with Literata behind it in the stack for any stray Cyrillic. Latin species names stay in Fraunces italic in both languages. All fonts are self-hosted through pinned `@fontsource-variable` packages; `src/ui/fonts.css` loads only the Latin, Latin Extended and Cyrillic subsets that are used (about 650 KB, precached).

**Alternatives.** Lora (softer, more calligraphic), PT Serif (designed for Cyrillic first, more sober), EB Garamond.

**What would change our mind.** Ukrainian headings that read as a different voice from the English ones on a real phone, or a Fraunces release with Cyrillic.

---

## ADR-009 — Listen: sound events from overlapping windows

**Status:** proposed (2026-12-09)

**Context.** BirdNET+ hears 3 s at a time and scores every class independently. A walk produces a stream of windows, some with one bird, some with several, most with none. The journal wants one page per song, with clues the listener can hear for themselves, and the honesty rule wants one identification per piece of evidence.

**Decision.**
- **Windows** start every 1.5 s (`src/config/listen.ts`), so every moment is heard twice. One window is in flight at a time; a phone that falls behind skips the oldest waiting windows, never the newest. Stopping hears out the tail.
- **Events:** consecutive windows where some bird reaches the detection score form one sound event, cut at 15 s.
- **Singers** (added 2026-12-10, Phase 7): an event is split by when each bird sang (`singers` in `src/listen/events.ts`). Each bird that reaches the detection score is matched to its windows. Birds whose windows nest, or share at least half of them (Jaccard ≥ `sameSoundOverlap`, 0.5), are one sound: one bird, or one bird read two ways. The rest started or stopped apart, so they are separate singers, each with its own circle, span, measurement and identification. A singer's candidates leave out the birds heard as the other singers.
- Each singer is identified once, from the best score of each bird over its windows (`heardIn`), through `src/identify/`. The evaluation-set builder splits each recording the same way and keeps the singer heard in the most windows (`mainSinger`), since a recording is labelled with the bird it was made for. The label never chooses the singer.
- **Clues** are measured from the event's own audio in a worker: the band holding 90% of the energy above the clip's noise floor, the phrases (hysteresis on that energy) and a steady beat. Each candidate adds where it matched best and in how many windows. Every clue points at a span of the saved clip.
- **Prior:** the pack's weekly presence, as for every sense. The geomodel is not downloaded for Listen (it saves 10 MB); the pack's presence already comes from it.
- **Saving:** a find keeps its event's clip (1 s either side, 16-bit WAV at 32 kHz); the whole recording only when asked.

**Alternatives.** One find per window (dozens of pages for one robin); one identification per species per session (loses when and where in the recording, and the clip); the geomodel at the phone's exact place (more precise, but a second prior beside the pack's, and coordinates in the loop).

**Known limit.** Two birds that start and stop together, within a window or two of each other, still share an event: both appear as candidates of one identification, and the quieter one never leads. So does a short call inside a longer song. Telling those apart needs onsets finer than the 1.5 s hop, or the sound's own spectrum. A bird misread in a run of windows that only partly overlaps the true singer's would show as a second singer; nesting and overlap keep the common case, a second reading inside one song, as one sound.

**What would change our mind.** Field sessions where overlapping singers are the norm (a spring dawn chorus, Phase 9), or phones that can't keep up with a 1.5 s hop.

