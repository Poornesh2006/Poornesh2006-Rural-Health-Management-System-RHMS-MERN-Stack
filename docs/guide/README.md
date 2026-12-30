# How the guide is made

The guide is one text (`content.mjs`) with two results: `docs/Project-Guide.pdf` and the web page in `frontend/public/guide`, shown at `/guide/` on the site. Every picture and film is taken from the running app, using a separate local database filled with invented people. Nothing comes from the live site.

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

4. Make the PDF and the web page. This also reports any page whose content does not fit.

   ```powershell
   node docs/guide/build.mjs
   ```

`parts.mjs` holds the building blocks, `charts.mjs` the diagrams, `art.mjs` the drawings and `guide.css` the look.
