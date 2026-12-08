# Stezhka — nature discovery app

7 Dec 2026 · @Ivan

## Overview

Stezhka is a pocket naturalist's notebook: it helps you find out what lives around you by listening, looking and reading the signs nature leaves behind. Point it at a birdsong, a tree or a footprint in the snow, and it tells you what it most likely is, why it thinks so, and what is worth knowing about it.

The name means "path". Stezhka is a small forest path in Ukrainian. A path is where every walk in nature starts.

**Who it is for:** anyone curious about nature who isn't an expert, from a walk in a city park to a weekend in the forest. It starts with the nature of Warsaw and central Poland.

Stezhka is a personal project built for fun and learning. It has no business goals; it should simply be a joy to use and to build.

## Three ways to discover

The home screen offers three "senses", each one tap away.

| Mode | What you do | What it recognises |
|---|---|---|
| **Listen** | Hold up the phone and let it listen | Birds now; frogs and insects later |
| **Snap** | Photograph a leaf, bark, flower or fruit | Trees and plants |
| **Tracks** | Photograph a footprint or another sign | Mammals and birds, from footprints, feathers and other traces |

**Listen** shows a live spectrogram: the sound drawn as marks on graph paper. When a bird is recognised, its song is circled and labelled by hand right on the drawing, so you can see which sound belonged to which bird. A list underneath grows as new species are heard.

**Snap** works best with a clear photo of one part of a plant. In winter, when leaves are gone, bark and buds are enough to recognise many trees.

**Tracks** is a detective mode. You place a coin or your hand next to the print for scale, and Stezhka measures it, counts toes, checks for claw marks and the shape of the pads. It can ask for a second photo of the whole trail, because the walking pattern often settles the answer.

## Honest identification

Stezhka never pretends to be sure. Every answer is a short list of candidates with how likely each one is, e.g. "Red fox 64% · Domestic dog 26% · Raccoon dog 10%".

- **Why we think so.** Each answer lists the clues it used, in plain words: "4 toes with claw marks", "an X fits between the pads", "three clear two-note phrases".
- **Place and season matter.** A guess is checked against what actually lives here at this time of year. A lion print in a Polish forest is ruled out; a bird that only arrives in May is unlikely in December.
- **What would help.** When the evidence is thin, Stezhka says what would make it surer: a photo of the whole trail, a closer shot of the bark, a few more seconds of song.
- **"I don't know" is allowed.** If nothing fits well, it says so instead of guessing.

The goal is that you learn to see the clues yourself, not just collect labels.

## Field journal and collection

Every find becomes a page in your notebook.

- **Species page:** a sketch of the species, its name in your language and in Latin, how to recognise it (looks, song, tracks), the clues behind the identification, and your own recording or photo.
- **Notes in the margin:** add a line in your own words ("two birds answering each other near the pond"). Date, time and place are written in automatically, like a real field diary.
- **Collection:** every species you have found, filtered by birds, trees and tracks, with a simple count such as "23 of 140 species found around Warsaw".
- **Empty silhouettes:** species that live nearby but you haven't found yet appear as dashed outlines with a hint ("sings in May", "near rivers"). They turn the collection into a gentle reason to go out again.
- **Map of finds:** your personal atlas of where you heard, saw or tracked what.

## Seasons, learning and quests

Nature changes every week, and Stezhka follows it.

- **Today's note:** the home screen opens with a short handwritten note about what is worth looking for right now, e.g. "Fresh snow last night — a perfect day for tracks."
- **What's around this week:** species that people are currently observing in your area, so you know what you have a real chance to find.
- **Seasonal quests:** small goals that send you outside, such as "find 5 kinds of tracks while the snow lasts" or "hear the first spring songbirds".
- **Learn by ear:** a quiz that plays songs of birds you've already found and asks you to name them, so you start recognising them without the phone.
- **Dawn chorus:** record 10 minutes at sunrise and get a timeline of who sang, when and how often.

## UI direction: the naturalist's notebook

Stezhka should feel like a 19th-century naturalist's field diary that came to life in your phone: paper, ink, watercolour and handwritten notes, not glossy tech. Mockups of five screens are on the design canvas (made under the working name Fieldbook): [Fieldbook — nature app mockups](https://claude.ai/artifact/2s8v6jnn48Rby9gwBTfxWh#page-dcb81aee8d83).

### Principles

- **Drawn, not rendered.** Frames, dividers, buttons and icons look hand-drawn, with slightly uneven lines. Nothing is perfectly straight.
- **Calm and quiet.** Nature is the star. Few colours, lots of paper, no flashing badges or loud notifications.
- **Notes in the margin.** Personal, changing information (dates, places, your notes, today's tip) is written "by hand"; stable facts are set in print.
- **Readable first.** The handmade look never costs legibility: body text stays in a clean typeface and meets contrast standards.

### Colour

| Role | Colour | Hex |
|---|---|---|
| Paper (background) | Warm old paper | `#F3ECDC` |
| Card paper | Lighter sheet | `#FBF7EE` |
| Ink (text, lines) | Dark sepia ink | `#2A2722` |
| Secondary ink | Faded ink | `#5B544A` |
| Birds and sound | Sky-blue watercolour | `#5B7F96` |
| Plants and trees | Moss green | `#4F6B32` |
| Tracks and animals | Rust | `#9C4A2A` |
| Notes and highlights | Ochre | `#A8741F` |

Each discovery type has its own watercolour colour, used for icon washes, confidence bars and labels, so you can tell a bird from a tree at a glance.

### Type

- **Headings:** Fraunces, a warm old-style serif that recalls printed field guides. Latin names are set in its italic.
- **Body and interface:** Inter, plain and highly legible at small sizes.
- **Handwritten notes:** Caveat, used only for short notes, dates, places, labels on drawings and confidence numbers. Never for long text.

### Drawn elements

- **Wobbly frames** around cards and buttons instead of rounded rectangles.
- **Watercolour washes:** soft, irregular colour blobs behind icons and on highlight notes.
- **Pencil annotations:** circles, arrows and labels drawn over spectrograms and photos, e.g. a measured line "5.5 cm" next to a footprint.
- **Graph paper** under the live spectrogram, like a lab notebook.
- **Dashed lines** for anything not yet found or uncertain: empty collection slots, runner-up guesses.

### Icons and illustration

- **Icons:** simple line drawings with a slightly uneven stroke, in ink, drawn as one consistent family (bird, leaf, paw print, notebook, map).
- **Species pictures:** sketch-style drawings in the spirit of old field guides. Public-domain scientific illustrations from historical natural-history books are a good source, with licences checked for each image.
- **No emoji, no photos as decoration.** Photos appear only where they are your own evidence.

### Motion and sound

- **Ink-like motion:** lines draw themselves in when a result appears, a circle is "sketched" around a recognised song.
- **Page-turn feel** when moving between notebook pages.
- **Light haptic tap** when a new species joins your collection. Nothing else buzzes.

### Accessibility

- Text contrast of at least 4.5:1 on paper, including small grey labels.
- Touch targets of at least 44 px, even for drawn buttons.
- Discovery types differ in lightness as well as colour, and always carry an icon or label, so colour is never the only signal.
- Handwritten fonts are used only for short, non-essential text; everything important also exists in print.

## In the field

- **Works without signal.** Forests and riverbanks often have no coverage, so listening and identifying should work offline, with results synced later.
- **Private by default.** Recordings, photos and the places you found things stay on your device unless you choose to share them.
- **Optional citizen science.** You can send good observations to open biodiversity projects such as iNaturalist, where they help researchers.
- **Safety rules that never bend:**
  - Mushrooms (a later module) are identified by species only. Stezhka never says whether something is edible.
  - Exact locations of rare or sensitive species (nests, dens) are never shown publicly.
  - Tips encourage watching from a distance and never disturbing animals or nests.

## Roadmap

The order follows the seasons, so each module ships when nature makes it useful.

1. **Winter (now):** Listen for birds with the live spectrogram; trees from bark and buds; tracks in the snow while it lasts; the notebook and species pages.
2. **Spring (March–May):** songbirds return, so Listen becomes the main mode; leaves and flowers for Snap; the dawn chorus recorder; the collection with empty silhouettes.
3. **Summer–autumn:** insects and butterflies, frogs by sound, mushrooms (species only), the map of finds and seasonal quests.

## Ideas for later

- **More signs:** feathers, nests, gnawed cones and bark, other traces animals leave.
- **One combined answer:** a footprint, a sound nearby and the place together give one stronger guess.
- **Shared walks:** compare collections with a friend, or follow someone's nature walk as a trail.
- **Learn mode:** short lessons built from your own finds, e.g. "how to tell a great tit from a blue tit by song".
