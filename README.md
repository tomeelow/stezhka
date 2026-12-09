# Stezhka

A pocket naturalist's notebook for Warsaw and central Poland: listen to a birdsong, look at a tree, read a footprint. Stezhka says what it most likely is and why, and keeps every find as a page of a field journal. It's an installable web app that works offline.

- [Product brief](docs/product_brief.md) and the [Fieldbook mockups](https://claude.ai/artifact/2s8v6jnn48Rby9gwBTfxWh#page-dcb81aee8d83)
- [Implementation plan and progress](docs/implementation_plan.md) · [Architecture decisions](docs/ADR.md)

## Develop

Needs Node 26 and pnpm 12.

```bash
pnpm install
pnpm fetch-models   # BirdNET+ models into public/models/, checked by SHA-256 (about 80 MB)
pnpm dev            # http://localhost:5173
pnpm verify         # typecheck, lint, format check, unit tests
pnpm e2e            # Playwright on a production build, emulating Android Chromium and iPhone WebKit
pnpm build-pack     # rebuild data/pack/pack.json from data/pack-sources/ (after fetch-models)
pnpm fetch-names    # refresh Wikidata name candidates when the tree or mammal lists change
```

## Phase 0 spikes on a phone

The spike pages live at `/spikes/`:

- **A · Mic:** raw audio, sample rate, spectrogram speed, what happens on screen lock
- **B · BirdNET:** model download, cold start, time per window, geomodel
- **C · Storage:** persistent storage, quota, IndexedDB blobs

The mic and the service worker need HTTPS, so open the deployed site (GitHub Pages, see `.github/workflows/deploy.yml`) or an HTTPS tunnel to `pnpm preview`, not a LAN address. Run each spike in the browser and again from the home-screen app, then paste the copied results into `docs/ADR.md`.

## Credits

Bird and other sound identification uses [BirdNET+](https://github.com/birdnet-team) V3.0 and the BirdNET+ Geomodel V4.0, Apache-2.0, under BirdNET's acceptable use policy. Neither the BirdNET project nor its makers endorse Stezhka.
