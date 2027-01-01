// Caches the whole app for offline use. Bump VERSION after changing any file.
const VERSION = 'text-pwa-v1';
const FILES = ["./", "_locales/da/messages.json", "_locales/de/messages.json", "_locales/en/messages.json", "_locales/en_GB/messages.json", "_locales/es/messages.json", "_locales/es_419/messages.json", "_locales/fi/messages.json", "_locales/fr/messages.json", "_locales/fr_CA/messages.json", "_locales/it/messages.json", "_locales/ja/messages.json", "_locales/ko/messages.json", "_locales/nl/messages.json", "_locales/no/messages.json", "_locales/pl/messages.json", "_locales/pt_BR/messages.json", "_locales/ru/messages.json", "_locales/sv/messages.json", "_locales/zh_CN/messages.json", "_locales/zh_TW/messages.json", "css/app.css", "css/print.css", "icon/128x128.png", "icon/16x16.png", "icon/192x192.png", "icon/256x256.png", "icon/32x32.png", "icon/48x48.png", "icon/512x512.png", "icon/64x64.png", "icon/96x96.png", "index.html", "js/app.js", "js/controllers/dialog.js", "js/controllers/hotkeys.js", "js/controllers/menu.js", "js/controllers/search.js", "js/controllers/settings.js", "js/controllers/window.js", "js/editor-cm.js", "js/i18n-template.js", "js/pwa-shim.js", "js/search.js", "js/settings.js", "js/tabs.js", "js/util.js", "manifest.webmanifest", "third_party/codemirror.next/codemirror.next.bin.js", "third_party/jquery/jquery-1.8.3.min.js", "third_party/material-components-web/material-components-web.min.css", "third_party/material-components-web/material-components-web.min.js", "third_party/material-design-icons/iconfont/MaterialIcons-Regular.eot", "third_party/material-design-icons/iconfont/MaterialIcons-Regular.ttf", "third_party/material-design-icons/iconfont/MaterialIcons-Regular.woff", "third_party/material-design-icons/iconfont/MaterialIcons-Regular.woff2", "third_party/material-design-icons/iconfont/material-icons.css"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys
      .filter((k) => k.startsWith('text-pwa-') && k !== VERSION)
      .map((k) => caches.delete(k)))).then(() => clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then((r) => r || fetch(e.request)));
});
