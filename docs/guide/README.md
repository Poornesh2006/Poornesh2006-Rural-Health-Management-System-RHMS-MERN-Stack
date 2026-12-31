# How the guides are made

There are two: the how-to guide (steps 1 to 5) and the study guide (below).

The how-to guide is one text (`content.mjs`) with two results: `docs/Project-Guide.pdf` and the web page in `frontend/public/guide/how-to`, shown at `/guide/how-to/` on the site. Every picture and film is taken from the running app, using a separate local database filled with invented people. Nothing comes from the live site.

1. Start the local copy. This prepares its database and builds the app. It needs MongoDB on this computer.

   ```powershell
   node docs/guide/serve.mjs
   ```

2. In a second terminal, take the pictures. A full run needs a freshly started server.

   ```powershell
   node docs/guide/capture.mjs
   ```

3. Record the films. Set `FFMPEG` to the full path of ffmpeg first.

   ```powershell
   node docs/guide/walkthroughs.mjs
   ```

4. Make the study guide first (see below): both guides show the same films.

5. Make the PDF and the web page. This also reports any page whose content does not fit.

   ```powershell
   node docs/guide/build.mjs
   ```

`parts.mjs` holds the building blocks, `charts.mjs` the diagrams, `art.mjs` the drawings and `guide.css` the look.

## The study guide

It is in the folder `study` and becomes `docs/RHMS-Study-Guide.pdf`, `docs/RHMS-Viva-QA.pdf`, the page `/guide/` and the films page `/guide/videos/`.

| File | What it holds |
| --- | --- |
| `chapters-1.mjs` to `chapters-3.mjs` | The chapters |
| `questions.mjs` | The questions, one on each line |
| `charts.mjs`, `flows.mjs` | The diagrams |
| `diagrams.mjs` | Films the diagrams (needs `FFMPEG`) |
| `capture.mjs` | Extra pictures of the app |
| `record.mjs`, `facts.mjs`, `api-words.txt` | Real API answers and the database fields, written to `facts.json` |
| `build.mjs` | Makes everything and reports broken links, pictures and pages that do not fit |

Build it with:

```powershell
node docs/guide/study/build.mjs
```

Pieces of code in the guide are copied from the source files during the build. If a piece was renamed, the build stops and says which one.
