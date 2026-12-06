# Pocket Shelf

A tiny app store made of plain HTML, CSS and JavaScript. Every app is a Progressive Web App (PWA) in its own folder, and the store itself is installable too. No build step, no dependencies.

## What's inside

```
pwa-app-store/
├── index.html            Store page
├── style.css             Store styles
├── app.js                Store logic (search, filters, "Save offline")
├── apps.json             The list of apps shown in the store
├── sw.js                 Store service worker
├── manifest.webmanifest  Store manifest
├── icon-192.png / icon-512.png
├── .github/workflows/pages.yml   Auto-deploy to GitHub Pages
└── apps/
    ├── calculator/       Each app is self-contained:
    ├── notes/              index.html
    ├── todo/               manifest.webmanifest
    ├── timer/              sw.js
    ├── palette/            icon-192.png, icon-512.png
    └── _template/        Copy this to start a new app
```

Each app has its own manifest and service worker scoped to its folder, so it installs and updates on its own, separate from the store and from every other app.

## Run it locally

Service workers need `http://localhost` or HTTPS, so don't open the files directly.

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Publish on GitHub Pages

```bash
git init
git add .
git commit -m "Pocket Shelf"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/pwa-app-store.git
git push -u origin main
```

Then in the repo go to **Settings > Pages** and set **Source** to **GitHub Actions**. Each push to `main` deploys automatically. Your store will be at `https://YOUR-NAME.github.io/pwa-app-store/`.

All paths in the project are relative, so it works under a repo subpath, a custom domain, or the root of a user site.

## Add a new app

1. Copy `apps/_template` to `apps/my-app`.
2. Edit `apps/my-app/index.html`, and update `name`, `description` and `theme_color` in its `manifest.webmanifest`.
3. Replace `icon-192.png` and `icon-512.png` with your own square icons. Keep the artwork inside the middle 60% so it survives maskable cropping.
4. In `sw.js`, change the cache prefix (`my-app`, appears twice in the file) to your folder name. List any extra files your app needs in `FILES`.
5. Add an entry to `apps.json`:

```json
{
  "id": "my-app",
  "name": "My App",
  "description": "One sentence about what it does.",
  "category": "Tools",
  "path": "apps/my-app/",
  "color": "#1f6f5c",
  "files": [
    "apps/my-app/",
    "apps/my-app/index.html",
    "apps/my-app/manifest.webmanifest",
    "apps/my-app/icon-192.png",
    "apps/my-app/icon-512.png"
  ]
}
```

`files` is what the **Save offline** button downloads, so list every file the app needs.

## How installing works

The store uses the browser's new `<install>` element, so each app gets a button drawn by the browser itself:

```html
<install installurl="https://your-name.github.io/pwa-app-store/apps/notes/"></install>
```

- Each app's `manifest.webmanifest` has a unique `id`, which is what lets `installurl` work without any extra attributes. If you add an app whose manifest has no `id`, add `"manifestid"` to its `apps.json` entry (the computed ID from DevTools, Application tab, Identity).
- The element is available in Chrome and Edge 148 and later behind `about://flags/#web-app-install-element`. To make it work for visitors without the flag during the origin trial (148 to 153), register your site's origin at the origin trial page for "HTML Install Element" and put the token in the `<meta http-equiv="origin-trial">` comment found in `index.html` and each app's `index.html`.
- In browsers without it, the store shows the plain **Open** button, and each app shows its own Install button when the browser offers one (the old `beforeinstallprompt` flow).
- After a successful install from the store, the app's files are also saved for offline use.

## Updating an installed app

Browsers only refresh a service worker when its file changes. After editing an app, bump `VERSION` in that app's `sw.js` (for example `v1` to `v2`). Do the same in the root `sw.js` after editing the store.

## Notes

- Installing without the `<install>` element: open an app and use its Install button if the browser shows one. On iPhone, use Share, then Add to Home Screen.
- App data (notes, tasks, swatches) is stored in the browser's `localStorage`, so it stays on the device. Apps on the same domain share one storage space, so give each app its own key prefix.
- Apps can be written with any front-end tooling as long as the built files end up in the app's folder.
