const $ = id => document.getElementById(id);
const HAS_INSTALL = 'HTMLInstallElement' in window;
let apps = [], cat = 'All', term = '';
const savedIds = new Set(JSON.parse(localStorage.getItem('shelf.saved') || '[]'));

async function load() {
  try {
    const r = await fetch('apps.json', { cache: 'no-cache' });
    apps = (await r.json()).apps;
  } catch (e) {
    $('empty').hidden = false;
    $('empty').textContent = 'Could not load the app list. Check your connection and reload.';
    return;
  }
  const cats = ['All', ...new Set(apps.map(a => a.category))];
  const chips = $('chips');
  cats.forEach(c => {
    const b = document.createElement('button');
    b.className = 'chip'; b.type = 'button'; b.textContent = c;
    b.setAttribute('aria-pressed', c === cat);
    b.onclick = () => { cat = c; [...chips.children].forEach(x => x.setAttribute('aria-pressed', x === b)); render(); };
    chips.appendChild(b);
  });
  render();
}

function render() {
  const list = $('list'); list.innerHTML = '';
  const shown = apps.filter(a =>
    (cat === 'All' || a.category === cat) &&
    (a.name + ' ' + a.description + ' ' + a.category).toLowerCase().includes(term));
  shown.forEach(a => {
    const li = document.createElement('li'); li.className = 'item';
    const src = iconFor(a);
    let img;
    if (src) { img = document.createElement('img'); img.src = src; img.alt = ''; img.width = 64; img.height = 64; }
    else { img = document.createElement('div'); img.className = 'tile'; img.textContent = a.name.charAt(0).toUpperCase(); img.style.background = a.color || '#1f6f5c'; }
    const meta = document.createElement('div'); meta.className = 'meta';
    const h = document.createElement('h2'); h.textContent = a.name;
    const p = document.createElement('p'); p.textContent = a.description;
    meta.append(h, p);
    const acts = document.createElement('div'); acts.className = 'acts';
    const open = document.createElement('a'); open.className = 'open'; open.href = a.path; open.textContent = 'Open';
    open.setAttribute('aria-label', 'Open ' + a.name);
    const save = document.createElement('button'); save.className = 'save'; save.type = 'button';
    setSave(save, savedIds.has(a.id) ? 'done' : 'idle');
    save.onclick = () => saveOffline(a, save);
    const manifestUrl = manifestFor(a);
    if (HAS_INSTALL && manifestUrl) {
      // The browser draws this button itself. It takes the app's manifest URL (the manifest needs an id).
      const inst = document.createElement('install');
      inst.setAttribute('manifest', manifestUrl);
      if (a.manifestid) inst.setAttribute('manifestid', new URL(a.manifestid, location.href).href);
      inst.addEventListener('installresult', e => {
        if (e.result === 'success') { if (canCache(a)) saveOffline(a, save); }
        else if (e.result === 'invalid-data') {
          console.error('Cannot install ' + a.id + ': the manifest or manifestid is invalid (' + manifestUrl + ')');
          open.classList.remove('quiet'); inst.replaceWith(open);
        }
      });
      open.classList.add('quiet');
      acts.append(inst, open);
    } else {
      acts.append(open);
    }
    if (canCache(a)) acts.append(save);
    li.append(img, meta, acts);
    list.appendChild(li);
  });
  const empty = $('empty');
  empty.hidden = shown.length > 0;
  if (!shown.length) empty.textContent = term
    ? 'No apps match "' + term + '". Clear the search to see all ' + apps.length + ' apps.'
    : 'No apps in this category yet.';
}

// Icon: explicit "icon" wins; otherwise the app folder's icon; apps hosted elsewhere get a letter tile.
function iconFor(a) {
  if (a.icon) return a.icon;
  return /^https?:/i.test(a.path) ? null : a.path + 'icon-192.png';
}
// Manifest URL for the <install> element: explicit "manifest" wins; apps in a folder here use their own manifest.
function manifestFor(a) {
  if (a.manifest) return new URL(a.manifest, location.href).href;
  return /^https?:/i.test(a.path) ? null : new URL(a.path + 'manifest.webmanifest', location.href).href;
}
// "Save offline" only works for apps on this site that list their files.
function canCache(a) {
  return Array.isArray(a.files) && a.files.length > 0 && new URL(a.path, location.href).origin === location.origin;
}

function setSave(btn, state) {
  btn.dataset.state = state;
  btn.textContent = state === 'done' ? 'Saved offline' : state === 'busy' ? 'Saving...' : 'Save offline';
  btn.disabled = state === 'busy';
}

async function saveOffline(app, btn) {
  if (!('serviceWorker' in navigator)) { btn.textContent = 'Not supported'; return; }
  setSave(btn, 'busy');
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !reg.active) throw new Error('worker not active yet');
    reg.active.postMessage({ type: 'cache-app', id: app.id, files: app.files });
  } catch (e) { setSave(btn, 'idle'); }
}

navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => {
  if (e.data && e.data.type === 'cached') {
    if (e.data.ok) { savedIds.add(e.data.id); localStorage.setItem('shelf.saved', JSON.stringify([...savedIds])); }
    render();
  }
});

$('q').addEventListener('input', e => { term = e.target.value.trim().toLowerCase(); render(); });

// Register the store's service worker and handle the install button
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
let deferred;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('installStore').hidden = false; });
$('installStore').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('installStore').hidden = true; };
addEventListener('appinstalled', () => { $('installStore').hidden = true; });

load();
