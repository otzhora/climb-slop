# Climb Slop

Climb Slop is a mobile-first prototype for exploring indoor bouldering walls and marking problems on wall photos.

## Run locally

From the project directory, start a static server using Python 3.11 or later.

```sh
python -m http.server 4173 --bind 127.0.0.1 --directory web
```

Open [Climb Slop](http://127.0.0.1:4173/). The demo uses two overlapping crops of one licensed wall photo and a second view from the same gym. Visiting and editing are local to the browser session. [Photo credits](web/fixtures/credits.txt)

## Verify

Install dependencies and the pinned Chromium test browser with Node.js and npm. Clone with submodules if the harness is missing.

```sh
git submodule update --init
npm ci
npm run test:browser:install
python tools/harness.py check
python tools/harness.py test --full
```

- [Roadmap](docs/idea/roadmap.md)
- [WI-2 specification](docs/work-items/WI-2-digital-gym-wall/spec.md)
- [Browser processing architecture](docs/arch/ADR-2-browser-wall-processing.md)
