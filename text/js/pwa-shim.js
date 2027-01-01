// Replaces the Chrome App APIs the original code calls with web equivalents.
(() => {
  const later = (fn, ...a) => setTimeout(() => fn(...a), 0);

  // i18n: loaded synchronously because the template runs as soon as it loads.
  const load = (dir) => {
    try {
      const x = new XMLHttpRequest();
      x.open('GET', `_locales/${dir}/messages.json`, false);
      x.send();
      return x.status === 200 ? JSON.parse(x.responseText) : {};
    } catch { return {}; }
  };
  const [lang, region] = navigator.language.split('-');
  const messages = Object.assign(load('en'), load(lang),
      region ? load(`${lang}_${region.toUpperCase()}`) : {});
  const getMessage = (key, subs) => {
    const m = messages[key];
    if (!m) return '';
    const args = [].concat(subs ?? []);
    const fill = (s) => s.replace(/\$(\d)/g, (_, n) => args[n - 1] ?? '');
    const ph = Object.fromEntries(Object.entries(m.placeholders || {})
        .map(([k, v]) => [k.toLowerCase(), v.content]));
    return fill(m.message.replace(/\$(\w+)\$/g,
        (all, n) => ph[n.toLowerCase()] ?? all));
  };

  // Settings storage.
  const listeners = [];
  const read = (k) => {
    try { const v = localStorage.getItem(k); return v === null ? undefined : JSON.parse(v); }
    catch { return undefined; }
  };
  const area = {
    get(defaults, cb) {
      const out = {};
      for (const k in defaults) out[k] = read(k) ?? defaults[k];
      later(cb, out);
    },
    set(items) {
      const changes = {};
      for (const k in items) {
        try { localStorage.setItem(k, JSON.stringify(items[k])); } catch {}
        changes[k] = {newValue: items[k]};
      }
      later(() => listeners.forEach((f) => f(changes, 'sync')));
    },
    remove(k) { try { localStorage.removeItem(k); } catch {} },
  };

  // Files. Wraps a handle (or a plain File) in the old FileEntry interface.
  window.FileError = {QUOTA_EXCEEDED_ERR: 10, NOT_FOUND_ERR: 1, SECURITY_ERR: 2,
      INVALID_MODIFICATION_ERR: 9, INVALID_STATE_ERR: 7};

  const download = (name, blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  const entry = (handle, file) => ({
    handle,
    name: handle ? handle.name : file.name,
    file(cb) {
      if (handle) handle.getFile().then(cb, (e) => util.handleFSError(e));
      else cb(file);
    },
    createWriter(cb) {
      let blob;
      const writer = {
        truncate() { later(() => writer.onwrite()); },
        write(b) {
          blob = b;
          (async () => {
            if (handle) {
              const w = await handle.createWritable();
              await w.write(blob);
              await w.close();
            } else {
              download(file.name, blob);
            }
          })().then(() => writer.onwrite(), (e) => writer.onerror(e));
        },
      };
      cb(writer);
    },
  });

  const seen = [];  // handles already opened, to tell same-named files apart
  const getDisplayPath = async (e, cb) => {
    if (!e.handle) { e.path ??= `${e.name} #${seen.push(null)}`; return cb(e.path); }
    for (let i = 0; i < seen.length; i++) {
      if (seen[i] && await seen[i].isSameEntry(e.handle)) {
        return cb(`${e.name} #${i + 1}`);
      }
    }
    cb(`${e.name} #${seen.push(e.handle)}`);
  };

  const chooseEntry = async (opts, cb) => {
    try {
      if (opts.type === 'saveFile') {
        if (window.showSaveFilePicker) {
          cb(entry(await showSaveFilePicker({suggestedName: opts.suggestedName})));
        } else {
          const name = prompt('File name', opts.suggestedName);
          if (name) cb(entry(null, {name}));
        }
      } else if (window.showOpenFilePicker) {
        cb((await showOpenFilePicker({multiple: true})).map((h) => entry(h)));
      } else {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = true;
        input.onchange = () => cb([...input.files].map((f) => entry(null, f)));
        input.click();
      }
    } catch (e) {
      if (e.name !== 'AbortError') util.handleFSError(e);
    }
  };

  // Files opened from the OS (installed app only).
  let app = null;
  const pending = [];
  window.launchQueue?.setConsumer((params) => {
    const entries = params.files.map((h) => entry(h));
    if (!entries.length) return;
    if (app) app.openTabs(entries);
    else pending.push(...entries);
  });

  const background = {
    onWindowReady(textApp) {
      app = textApp;
      app.setHasChromeFrame(true);  // the browser draws the window buttons
      app.openTabs(pending.splice(0));
    },
    copyFileEntry: (e, cb) => cb(e),
    newWindow: () => window.open('index.html', '_blank', 'popup,width=700,height=700'),
  };

  const noop = () => {};
  window.chrome = {
    i18n: {getMessage},
    storage: {sync: area, local: area, onChanged: {addListener: (f) => listeners.push(f)}},
    runtime: {onInstalled: {addListener: noop},
        getBackgroundPage: (cb) => later(cb, {background})},
    fileSystem: {chooseEntry, getDisplayPath},
    app: {window: {current: () => ({focus: () => window.focus(), minimize: noop,
        maximize: noop, restore: noop, isMaximized: () => false,
        setAlwaysOnTop: noop})}},
  };

  addEventListener('beforeunload', (e) => {
    if (textApp.tabs_?.tabs_.some((t) => !t.isSaved())) e.preventDefault();
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
