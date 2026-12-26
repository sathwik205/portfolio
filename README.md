# Sathwik Sai Veerapuneni, portfolio

One beam of light moves through a concrete hall and reveals the work: a name, a face,
a leaf, a shaft of air, a floor of stones, a heartbeat, and then daylight.

Plain HTML, CSS and JavaScript. No framework, no installation, no build step.

## Look at it

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Browsers block the picture files when `index.html` is
opened directly from a folder, so use a local server.

## Change the words

Open `editor.html`, edit, choose **Download data.js**, replace the file here and commit.
Vercel publishes the production branch. `EDITING-GUIDE.txt` has the details.

## Where things are

| File | What it does |
| --- | --- |
| `data.js` | Every word, date and link |
| `index.html` | Page shell. The text inside `<main>` is written by `tools/bake.cjs` |
| `style.css` | Type, layout and the project panel |
| `js/content.js` | Turns `data.js` into the page and opens the project panels |
| `js/main.js` | Scroll, light and camera for every scene, in one loop |
| `js/glsl.js`, `js/glsl2.js` | The shaders |
| `js/gl.js` | A small WebGL helper |
| `js/rooms.js` | Camera and scale of each pre-rendered room |
| `js/lenis.min.js` | Smooth wheel scrolling (Lenis, MIT licence) |
| `assets/scenes/` | Light, depth and material maps, rendered in Blender |
| `assets/stills/` | Pictures used while loading, and when WebGL is missing |
| `editor.html`, `editor.css`, `editor.js` | The content editor |
| `tests/run.cjs` | Checks: `node tests/run.cjs` |

## Good to know

- The rooms are path-traced in Blender, but the light in them is calculated live. That is
  why shadows and beams follow the scroll and the pointer.
- In the customer scene each of the 1,400 stones is one row of the project's dataset, its
  height is that customer's spend, and the four groups come from K-Means.
- Visitors who ask their system for reduced motion get still pictures and all the text.
- If a computer cannot keep up, the page lowers its resolution, not its frame rate.
- After changing `data.js`, `node tools/bake.cjs` refreshes the text search engines see.
  The page itself is always up to date without it.
- The typeface is Archivo, under the SIL Open Font License (`assets/fonts/OFL.txt`).
