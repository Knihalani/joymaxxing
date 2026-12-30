# joymaxxing

A night garden of startup, VC and science things that inspire joy and hope.

You walk a moonlit path. Each glowing bud opens a small toy, then its true story, then blooms.
Wake all fifteen and the sun comes up.

## Run it

There is no build step and there are no dependencies. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. It can be hosted as is on any static host.

## Add something to the garden

1. In `index.html`, copy an `<article>` into the right bed and edit it. The HTML is the source of truth:
   the garden, the story panel and the "All fifteen" list all read from it.
   - `data-plant`: a species from `js/plants.js`
   - `data-toy`: a file in `js/toys/`
   - `data-order`: its place along the path, counting from 0
   - `data-color`: its colour in the interface
2. Reuse a species and toy, or make new ones. A species is a function that fills a `Mesh`.
   A toy is a function that takes the stage and returns `frame`, plus `down`, `move`, `up` and `assist` as needed.
   Call `s.done()` when it's finished. `assist` plays one step, for keyboard users and "Skip to the story".
3. The path was laid out for fifteen plants. For more, move `SEED_Z` in `js/world.js` (and the shoreline
   in `js/terrain.js` and `js/shaders.js`), and update the number words in `index.html` and `js/main.js`.

## How it's put together

| File | What it does |
|---|---|
| `js/main.js` | Walking, opening entries, saving progress, the morning |
| `js/world.js` | WebGL2 renderer and camera |
| `js/shaders.js` | Sky, lake, grass, flowers, willows, fireflies |
| `js/flora.js`, `js/plants.js` | The flower-growing kit and the species |
| `js/audio.js` | All sound, synthesised in the browser |
| `js/toys/` | One toy per entry, loaded only when opened |

Progress, wishes and planted seeds stay in the visitor's own browser. Nothing is sent anywhere.
On slower machines the garden lowers its resolution and grass density by itself. Without WebGL or JavaScript,
visitors get the full list. Add `?q=1` to the address to lock full quality while testing.

Fonts: Sorts Mill Goudy and Alegreya Sans, both under the SIL Open Font License.
