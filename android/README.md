# The RHMS Android app

The app opens the live website full screen, without a browser bar. New features on the
website appear in it by themselves. A new app file is only needed when something in this
folder changes, such as the icon, the name or the website's address.

## Release a new version

1. Set the version: `node scripts/android-app.mjs version 1.1.0`
2. Commit and push. On GitHub, open **Actions** and wait until **Android app** is green.
3. Sign it: `node scripts/android-app.mjs sign`. The file is placed in `frontend/public/downloads`.
4. Commit and push again, so the website offers the file.
5. On the live site, sign in as administrator. Open **Settings → App versions → Add a version**
   and copy the values that step 3 printed. People with the older app now see "Update available".
6. Optional: in **Actions**, run **Check the Android app**. It installs the live file on an emulator.

Step 3 needs Java and the GitHub command line (`gh`), both already on the owner's computer.

## The signing key

It is in the folder `RHMS-Signing-Key` in the owner's home folder, never in this project or on
GitHub. Keep a copy somewhere safe. Phones accept an update only when it is signed with the same key.
If the key is lost, people must remove the app and install a new one.

`frontend/public/.well-known/assetlinks.json` holds the key's public fingerprint. It lets Android
trust the app and hide the browser bar. `node scripts/android-app.mjs key` writes it.
