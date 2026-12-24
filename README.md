# Ghestak (قسطک)

A very simple Persian notebook for shop debts. Installable, works offline, and keeps all data on the device.

Payments to a shop are saved as records with a negative amount and reduce the total.

## Deploy to GitHub Pages

1. Create a public GitHub repository named `ghestak`.
2. Push these files to the root of the `main` branch.
3. In the repository, open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
4. After a minute or two, open `https://<username>.github.io/ghestak/`.

## Install on Android

Open the address in Chrome, then choose **Add to Home screen > Install** from the menu.
Open the app once while online; after that it works offline.

## Release an update

Change `VERSION` in `sw.js`, then push. An installed app downloads the update when opened online and shows it the next time it is opened. Saved debts are not affected.

If you add a new file, also add it to `FILES` in `sw.js`.

## Font

[Vazirmatn](https://github.com/rastikerdar/vazirmatn), bundled under the SIL Open Font License (`fonts/OFL.txt`).

## Backup

Use the ⋮ menu. Restoring a backup **replaces** all current records.
Clearing the browser's site data deletes the debts, so export a backup regularly.
Do not commit backup files to the public repository (`.gitignore` already excludes them).
