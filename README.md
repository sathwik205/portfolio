# Sathwik connects the dots

A machine learning portfolio drawn with 16,384 dots, the number of pixels FloraVision's
network sees (128 × 128). The same dots become a kolam, a portrait, a leaf passing
through a neural network, 5,000 air readings, 16,384 customers, a pulse, and finally a
drawing of the visitor's own name.

Plain HTML, CSS and JavaScript. No framework, no installation, no build step.

## Look at it

Open `index.html`. For everything, including the dotted portrait, serve the folder:

```
python3 -m http.server 8000
```

## Change the words

Open `editor.html`, edit, choose **Download data.js**, replace the file here and commit.
Vercel publishes whatever is on the production branch. `EDITING-GUIDE.txt` has details.

## Where things are

| File | What it does |
| --- | --- |
| `data.js` | Every project, date, skill and link |
| `index.html`, `style.css` | Page structure and design. Colours are at the top of `style.css` |
| `js/content.js` | Puts `data.js` on the page |
| `js/kolam.js` | The maths of the looping line |
| `js/net.js` | Runs the leaf network in the browser |
| `js/stage.js` | Draws the dots and the coloured grounds with WebGL |
| `js/scenes.js` | Tells the dots where to go in each section |
| `js/app.js` | Header, dialog, motion setting |
| `live-data/` | Data and weights taken from the project repositories |
| `editor*.{html,css,js}` | The content editor |
| `tests/run.cjs` | Checks: `node tests/run.cjs` |

The page colours are repeated in `PALETTE` in `js/stage.js`. Change both together.

## What the live parts really do

- **Leaf**: the corn model from the FloraVision repository, converted to float32. Output
  matches the Keras reference scores exported with it. The page shows the layers and no
  verdict, because the published models are not reliable yet.
- **Air**: K-nearest neighbours on two of the dataset's nine measurements, using the
  project's settings (k = 7, Manhattan distance, distance-weighted).
- **Customers**: PCA and K-Means on a random 16,384 of the 40,000 rows.
- **Pulse**: a tap tempo and a range check. It is a sketch, not the app itself.

## Good to know

- Motion follows the visitor's system setting and can be paused in the header or footer.
- Without WebGL the page falls back to flat colours, the real photo and all the text.
- The typeface is Anek Latin by Ek Type, under the SIL Open Font License
  (`assets/fonts/OFL.txt`).
