# joymaxxing

Fifteen startup, VC and science things worth being glad about. You run round a small planet, and there are fifteen
archways on it. Each one goes to a different place.

The planet fills with flowers as you go. Esc, or the arch at the end of each place, brings you back.

## Run it

No build step, nothing to install. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Any static host will do.

## Where things are

| | |
|---|---|
| `index.html` | The list of all fifteen: stories, links, dates, credits. The game reads names and teasers from here, and it's what people get without WebGL or JavaScript |
| `js/main.js` | Loop, going in and out, the menu, saving |
| `js/hub.js` | The planet, the rabbit, the arches, day and night |
| `js/rabbit.js` | How the rabbit hops, runs, jumps and turns |
| `js/lib.js` | Fetches files ahead of time and unpacks them off the main thread. `height.bin` files are squeezed ground heights |
| `js/flora.js`, `js/sky.js` | The planet's plants and its sky |
| `js/world.js` | What every place starts from: camera, sun, captions, the arch home, clearing up afterwards |
| `js/worlds/<id>.js` | One file per place, loaded when you go in |
| `js/real.js` | Shader patches, grass fields, scattering |
| `js/actor.js` | Animals and people: blends their clips by how fast they're really moving |
| `js/audio.js` | Sound |
| `assets/doors/` | The picture you see through each arch |
| `DESIGN.md` | What each place is made of, and the rules it was made by |

## Add a place

1. Copy an `<article>` in `index.html` and write its story. Its `id` is the name of the place.
2. Make `js/worlds/<id>.js`. Export `load` to fetch what it needs and a default function that builds it. The
   simplest one to copy is `burnt-library.js`.
3. Save a picture of its opening as `assets/doors/<id>.webp`.
4. The word "fifteen" is written out in `index.html` and `js/main.js`, so change it there.

## Performance

The planet is about 3.5 MB and a place adds up to 18 MB, fetched on the way in. Resolution drops by itself on slower
machines. Phones get lighter models and fewer plants. Leaving a place gives its memory back.
The controls are the same everywhere: drag to look around, scroll or pinch to go closer or further, click to go somewhere or use what you're holding, arrow keys to move. On a phone, the left thumb moves and the right thumb looks. The view never turns unless you turn it, except on a long run to an arch you clicked.

People who ask for less motion get no flying camera on the way in or home.

Progress is kept in the visitor's own browser. Nothing is sent anywhere.

## Credits and licences

Every model, photograph, recording and dataset is credited at the bottom of the list page. Check these before using
the site commercially: the Vesuvius Challenge images are non-commercial, and the licence for the Three D Scans
sculptures wasn't confirmed.

Three.js is MIT. Bagel Fat One and Gabarito are under the SIL Open Font License.
