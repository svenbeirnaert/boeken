/* Bibliotheca Halcón – kern: hulpfuncties, opslag, synchronisatie, foto's, wisselkoersen, ISBN, ui-bouwstenen.
   Zelfde opbouw als Valkerij Halcón. Geen build nodig. */
'use strict';
const APP_VERSION = '1.1.0';
const APP_CREDIT = 'Gemaakt door Sven Beirnaert met hulp van Claude AI';

/* ================= helpers ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const isoOf = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const todayISO = () => isoOf(new Date());
const fmtD = iso => iso ? iso.split('-').reverse().join('/') : '';
const fmtNum = n => new Intl.NumberFormat('nl-BE').format(n);
const CURRENCIES = { EUR: '€', USD: '$', GBP: '£' };
const CUR_NAMES = { EUR: 'euro', USD: 'dollar', GBP: 'pond' };
const fmtMoney = (n, cur = 'EUR') => n === '' || n == null || isNaN(n) ? '' : new Intl.NumberFormat('nl-BE', { style: 'currency', currency: cur }).format(n);
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const coll = new Intl.Collator('nl', { sensitivity: 'base', numeric: true });

const LANGS = [['nl', 'Nederlands'], ['en', 'Engels'], ['fr', 'Frans'], ['de', 'Duits'], ['xx', 'Andere']];
const langName = c => (LANGS.find(l => l[0] === c) || [, ''])[1];
const CONDITIONS = ['Nieuw', 'Zeer goed', 'Goed', 'Matig', 'Beschadigd'];
/* twee delen van de bibliotheek */
const TYPES = { book: { one: 'boek', more: 'boeken', One: 'Boek', More: 'Boeken' }, mag: { one: 'tijdschrift', more: 'tijdschriften', One: 'Tijdschrift', More: 'Tijdschriften' } };
const typeOf = b => b && b.type === 'mag' ? 'mag' : 'book';
const TT = b => TYPES[typeOf(b)];
const DEFAULT_CATS = ['Valkerij', 'Jacht', 'Natuur', 'Vogelgids', 'Kunst', 'Andere'];

/* ================= icons ================= */
const svgI = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  back: svgI('<path d="M15 18l-6-6 6-6"/>', 2.4),
  chev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  up: svgI('<path d="M6 15l6-6 6 6"/>', 2.6),
  down: svgI('<path d="M6 9l6 6 6-6"/>', 2.6),
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  x: svgI('<path d="M6 6l12 12M18 6L6 18"/>', 2.6),
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  edit: svgI('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  camera: svgI('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 1.8),
  check: svgI('<path d="M5 12l5 5 9-10"/>', 3.2),
  download: svgI('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  upload: svgI('<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>'),
  trash: svgI('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  restore: svgI('<path d="M4 12a8 8 0 1 0 2.3-5.6L4 9"/><path d="M4 4v5h5"/>'),
  book: svgI('<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/><path d="M8 7h7M8 10.5h7M8 14h4"/>', 1.8),
  search: svgI('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  grid: svgI('<rect x="4" y="4" width="6.5" height="7" rx="1"/><rect x="13.5" y="4" width="6.5" height="7" rx="1"/><rect x="4" y="13.5" width="6.5" height="7" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="7" rx="1"/>', 1.8),
  list: svgI('<path d="M9 6h12M9 12h12M9 18h12"/><rect x="3" y="4.5" width="3" height="3" rx=".5"/><rect x="3" y="10.5" width="3" height="3" rx=".5"/><rect x="3" y="16.5" width="3" height="3" rx=".5"/>', 1.8),
  sortAsc: svgI('<path d="M7 4v16M3 8l4-4 4 4"/><path d="M14 6h7M14 12h5M14 18h3"/>'),
  sortDesc: svgI('<path d="M7 20V4M3 16l4 4 4-4"/><path d="M14 6h3M14 12h5M14 18h7"/>'),
  barcode: svgI('<path d="M4 6v12M7 6v12M10 6v12M14 6v12M16 6v12M20 6v12"/><path d="M2 3h4M18 3h4M2 21h4M18 21h4M2 3v3M22 3v3M2 21v-3M22 21v-3"/>', 1.6),
  doc: svgI('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  table: svgI('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 15h18M9 4v16"/>'),
  tag: svgI('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>'),
  falcon: svgI('<path d="M4 15c3 0 5-1.5 6.5-4C12 8.5 14 6 17.5 6c1.4 0 2.5.6 3 1.5L19 9c0 4.5-3.5 9-9 9H5"/><path d="M8 18l-2 3M12 18l-1 3"/><circle cx="17" cy="8.5" r=".6" fill="currentColor"/>', 1.8),
  warn: svgI('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', 2.2),
  search2: svgI('<circle cx="10.5" cy="10.5" r="6"/><path d="M19.5 19.5L15 15"/><path d="M8 10.5h5"/>', 2.2),
};
const ORN = '<div class="orn"><i></i><b></b><i></i></div>';

/* ================= opslag (IndexedDB) =================
   stores: books (boeken), items (categorieën, instellingen), files (foto's op dit toestel, met wachtrij om op te laden) */
const CFG = window.BIBLIO_CONFIG || {};
const LS = 'biblio.';
const DB = {
  db: null, books: [], items: [],
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(CFG.dbName || 'bibliotheca', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of ['books', 'items', 'files']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  all(store) {
    return new Promise((res, rej) => { const q = this.db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  },
  get(store, id) {
    return new Promise(res => { const q = this.db.transaction(store).objectStore(store).get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  },
  put(store, obj) {
    return new Promise((res, rej) => { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).put(obj); t.oncomplete = () => res(obj); t.onerror = () => rej(t.error); });
  },
  del(store, id) {
    return new Promise((res, rej) => { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).delete(id); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
  },
  async load() {
    this.books = (await this.all('books')).filter(b => !b.deleted);
    this.items = (await this.all('items')).filter(x => !x.deleted);
  },
  book(id) { return this.books.find(b => b.id === id); },
  async saveBook(b, quiet) {
    b.kind = 'book'; b.updatedAt = Date.now(); b.dirty = true;
    const i = this.books.findIndex(x => x.id === b.id);
    i >= 0 ? this.books[i] = b : this.books.push(b);
    await this.put('books', b); if (!quiet) Sync.soon();
    return b;
  },
  async deleteBook(id) {
    const b = this.book(id);
    if (b) for (const f of ['cover', 'back']) if (b[f]) await Files.remove(b[f]);
    this.books = this.books.filter(x => x.id !== id);
    await this.put('books', { id, kind: 'book', deleted: true, updatedAt: Date.now(), dirty: true }); Sync.soon();
  },
  list(kind) { return this.items.filter(x => x.kind === kind); },
  item(id) { return this.items.find(x => x.id === id); },
  async saveItem(x, quiet) {
    x.updatedAt = Date.now(); x.dirty = true;
    const i = this.items.findIndex(y => y.id === x.id);
    i >= 0 ? this.items[i] = x : this.items.push(x);
    await this.put('items', x); if (!quiet) Sync.soon();
    return x;
  },
  async deleteItem(id, quiet) {
    const x = this.item(id);
    this.items = this.items.filter(y => y.id !== id);
    await this.put('items', { id, kind: x ? x.kind : 'unknown', deleted: true, updatedAt: Date.now(), dirty: true });
    if (!quiet) Sync.soon();
  },
};
const storeOf = kind => kind === 'book' ? 'books' : 'items';

/* ---------- categorieën ---------- */
const catId = name => 'cat_' + norm(name);
const cats = () => DB.list('cat').sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || coll.compare(a.name, b.name));
const catName = id => (DB.item(id) || {}).name || '';
/** eenmalig (en veilig om te herhalen): alles in de categorie "Tijdschrift(en)" verhuist naar het deel Tijdschriften */
async function migrateMagazines() {
  const magCats = DB.list('cat').filter(c => ['tijdschrift', 'tijdschriften'].includes(norm(c.name))).map(c => c.id);
  if (!magCats.length) return false;
  let n = 0;
  for (const b of DB.books) if (magCats.includes(b.cat)) { b.type = 'mag'; b.cat = ''; await DB.saveBook(b, true); n++; }
  for (const id of magCats) if (!DB.books.some(b => b.cat === id)) await DB.deleteItem(id, true);
  Sync.soon();
  if (n) toast(`${plural(n, 'tijdschrift', 'tijdschriften')} verhuisd naar het deel Tijdschriften`);
  return true;
}
async function ensureCats() {
  // vaste id's: twee toestellen die tegelijk starten maken geen dubbele categorieën
  if (DB.list('cat').length || localStorage.getItem(LS + 'catsSeeded')) return;
  let i = 0;
  for (const name of DEFAULT_CATS) { const id = catId(name); if (!DB.item(id)) await DB.saveItem({ id, kind: 'cat', name, order: i }, true); i++; }
  localStorage.setItem(LS + 'catsSeeded', '1'); Sync.soon();
}

/* ================= online synchronisatie (Supabase) ================= */
const TABLE = CFG.table || 'books';
const Sync = {
  sb: null, user: null, busy: false, again: false, timer: null,
  status: 'local', lastOk: +localStorage.getItem(LS + 'lastSyncOk') || 0, error: '',
  get enabled() { return !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase); },
  init() {
    if (!this.enabled) return;
    this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bibliotheca-auth' } });
  },
  async session() {
    if (!this.sb) return null;
    const { data } = await this.sb.auth.getSession();
    this.user = data.session ? data.session.user : null;
    return this.user;
  },
  soon() { if (!this.user) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 1200); },
  async run() {
    if (!this.user) return;
    if (this.busy) { this.again = true; return; }
    if (!navigator.onLine) { this.setStatus('offline'); return; }
    this.busy = true; this.setStatus('busy');
    try {
      await Files.uploadPending();
      await this.push();
      const changed = await this.pull();
      this.lastOk = Date.now(); localStorage.setItem(LS + 'lastSyncOk', this.lastOk);
      this.error = ''; this.setStatus('ok');
      if (changed && await migrateMagazines()) render(true);
      else if (changed && !$('.sheet.show') && !/bewerk|nieuw|lijst/.test(curHash()) && !document.activeElement.matches('input,textarea,select')) render(true);
    } catch (e) {
      console.warn('sync', e); this.error = e.message || String(e);
      this.setStatus(navigator.onLine ? 'error' : 'offline');
    }
    this.busy = false;
    if (this.again) { this.again = false; this.run(); }
    Rates.fill();
  },
  async push() {
    for (const store of ['books', 'items']) {
      const dirty = (await DB.all(store)).filter(r => r.dirty);
      for (let i = 0; i < dirty.length; i += 50) {
        const chunk = dirty.slice(i, i + 50);
        const rows = chunk.map(r => {
          const { dirty, ...data } = r;
          return { id: r.id, kind: store === 'books' ? 'book' : r.kind, data, updated_at: r.updatedAt || 0, deleted: !!r.deleted };
        });
        const { error } = await this.sb.from(TABLE).upsert(rows);
        if (error) throw error;
        for (const r of chunk) {
          const cur = await DB.get(store, r.id);
          if (cur && cur.updatedAt === r.updatedAt) { cur.dirty = false; await DB.put(store, cur); }
        }
      }
    }
  },
  async pull() {
    let since = localStorage.getItem(LS + 'pullSince') || '1970-01-01T00:00:00Z', changed = false;
    let from = new Date(new Date(since).getTime() - 5000).toISOString();
    for (;;) {
      const { data, error } = await this.sb.from(TABLE).select('id,kind,data,updated_at,deleted,server_ts')
        .gt('server_ts', from).order('server_ts', { ascending: true }).limit(200);
      if (error) throw error;
      for (const row of data) {
        const store = storeOf(row.kind);
        const local = await DB.get(store, row.id);
        if (local && (local.updatedAt || 0) > row.updated_at) continue;
        if (local && (local.updatedAt || 0) === row.updated_at && !local.dirty) continue;
        const rec = row.deleted ? { id: row.id, kind: row.kind, deleted: true, updatedAt: row.updated_at, dirty: false }
          : { ...row.data, updatedAt: row.updated_at, dirty: false, deleted: false };
        await DB.put(store, rec); changed = true;
      }
      if (data.length) { from = data[data.length - 1].server_ts; if (from > since) since = from; }
      if (data.length < 200) break;
    }
    localStorage.setItem(LS + 'pullSince', since);
    if (changed) await DB.load();
    return changed;
  },
  setStatus(s) { this.status = s; const el = $('#syncdot'); if (el) el.className = 'syncdot ' + s; },
  label() {
    if (!this.enabled) return 'Gegevens enkel op dit toestel';
    const t = this.lastOk ? new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(this.lastOk) : 'nog nooit';
    const extra = Files.pendingCount ? ` · ${Files.pendingCount} foto('s) wachten om op te laden` : '';
    return ({ ok: `Gesynchroniseerd · ${t}`, busy: 'Bezig met synchroniseren…', offline: `Offline – wordt later gesynchroniseerd (laatst: ${t})`, error: `Synchronisatie mislukt (laatst gelukt: ${t})`, local: `Laatst gesynchroniseerd: ${t}` }[this.status]) + extra;
  },
  async signIn(email, password) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw error; this.user = data.user;
  },
  async signOut() {
    await Files.uploadPending().catch(() => {});
    await this.push().catch(() => {});
    await this.sb.auth.signOut();
    this.user = null;
    for (const st of ['books', 'items', 'files']) for (const r of await DB.all(st)) await DB.del(st, r.id);
    for (const k of ['pullSince', 'lastSyncOk', 'catsSeeded']) localStorage.removeItem(LS + k);
    await DB.load();
  },
};

/* ================= foto's =================
   Elke foto: een klein voorbeeld (thumb, zit in de boekgegevens: werkt offline en in de PDF-lijst)
   + de foto op volle grootte: eerst op dit toestel bewaard, daarna (online) opgeladen naar Supabase Storage. */
const BUCKET = CFG.bucket || 'bibliotheca';
const Files = {
  pendingCount: 0, urls: {},
  /** maakt van een gekozen foto {thumb, local}; de grote foto wacht op dit toestel tot hij opgeladen is */
  async fromPicked(file, bookId, field) {
    const big = await readImage(file, 1400, 0.8);
    const thumb = await readImage(file, field === 'cover' ? 320 : 240, 0.72);
    const blob = await (await fetch(big)).blob();
    const id = uid();
    await DB.put('files', { id, blob, type: 'image/jpeg', pending: true, bookId, field, createdAt: Date.now() });
    this.pendingCount++;
    return { thumb, local: id };
  },
  async uploadPending() {
    const all = await DB.all('files'); const pend = all.filter(f => f.pending);
    this.pendingCount = pend.length;
    if (!pend.length || !Sync.user || !navigator.onLine) return;
    for (const f of pend) {
      const b = await DB.get('books', f.bookId);
      const ref = b && !b.deleted && b[f.field];
      if (!ref || ref.local !== f.id) {
        // nog niet bewaard (boek wordt net bewerkt): laten staan; pas na een dag opruimen (vervangen foto of gewist boek)
        if ((b && b.deleted) || Date.now() - (f.createdAt || 0) > 864e5) await DB.del('files', f.id);
        continue;
      }
      const path = `${Sync.user.id}/${f.id}.jpg`;
      const { error } = await Sync.sb.storage.from(BUCKET).upload(path, f.blob, { contentType: 'image/jpeg', upsert: true });
      if (error) throw new Error('Foto opladen mislukt: ' + (error.message || error));
      f.pending = false; f.path = path; await DB.put('files', f);
      const cur = DB.book(b.id) || b;
      if (cur[f.field] && cur[f.field].local === f.id) { cur[f.field] = { ...cur[f.field], path }; await DB.saveBook(cur, true); }
    }
    this.pendingCount = (await DB.all('files')).filter(f => f.pending).length;
  },
  async count() { this.pendingCount = (await DB.all('files')).filter(f => f.pending).length; },
  /** url van de grote foto (of null) */
  async url(ref) {
    if (!ref) return null;
    if (ref.local) { const f = await DB.get('files', ref.local); if (f && f.blob) return URL.createObjectURL(f.blob); }
    if (ref.path && Sync.sb && navigator.onLine) {
      const c = this.urls[ref.path]; if (c && c.until > Date.now()) return c.url;
      const { data, error } = await Sync.sb.storage.from(BUCKET).createSignedUrl(ref.path, 3600);
      if (!error) { this.urls[ref.path] = { url: data.signedUrl, until: Date.now() + 3300e3 }; return data.signedUrl; }
    }
    return null;
  },
  /** de grote foto als Blob (op dit toestel of online), of null */
  async blob(ref) {
    if (!ref) return null;
    if (ref.local) { const f = await DB.get('files', ref.local); if (f && f.blob) return f.blob; }
    if (ref.path && Sync.sb && navigator.onLine) {
      try { const { data, error } = await Sync.sb.storage.from(BUCKET).download(ref.path); if (!error && data) return data; } catch (e) { console.warn(e); }
      try { const u = await this.url(ref); if (u) { const r = await fetch(u); if (r.ok) return await r.blob(); } } catch (e) { console.warn(e); }
    }
    return null;
  },
  async remove(ref) {
    try {
      if (ref.local) await DB.del('files', ref.local);
      if (ref.path && Sync.sb && navigator.onLine) await Sync.sb.storage.from(BUCKET).remove([ref.path]);
    } catch (e) { console.warn(e); }
  },
};

/* ================= wisselkoersen (ECB via Frankfurter, gratis, geen account) ================= */
const ECB_START = '1999-01-04';
const Rates = {
  busy: false,
  async get(cur, date) {
    const d = date && date <= todayISO() ? date : 'latest';
    try {
      const r = await fetch(`https://api.frankfurter.dev/v1/${d}?base=${cur}&symbols=EUR`);
      if (!r.ok) throw new Error('koers ' + r.status);
      const j = await r.json();
      if (!j.rates || !j.rates.EUR) throw new Error('geen koers');
      return { rate: j.rates.EUR, date: j.date };
    } catch (e) {
      // reserve: nieuwere versie van dezelfde dienst
      const r = await fetch(`https://api.frankfurter.dev/v2/rate/${cur}/EUR${d === 'latest' ? '' : '?date=' + d}`);
      if (!r.ok) throw e;
      const j = await r.json();
      if (!j.rate) throw e;
      return { rate: j.rate, date: j.date || (d === 'latest' ? todayISO() : d) };
    }
  },
  /** zet priceEUR van een boek (zonder te bewaren); geeft true als iets veranderde */
  async apply(b) {
    if (b.eurManual) return false;
    const p = num(b.price), cur = b.currency || 'EUR';
    if (p == null) { const ch = b.priceEUR != null || b.ratePending; b.priceEUR = null; b.rate = null; b.rateDate = ''; b.ratePending = false; return ch; }
    if (cur === 'EUR') { const ch = b.priceEUR !== p; b.priceEUR = p; b.rate = null; b.rateDate = ''; b.ratePending = false; return ch; }
    if (b.bought && b.bought < ECB_START) { b.priceEUR = null; b.ratePending = false; b.rate = null; b.rateDate = ''; return true; }
    if (!navigator.onLine) { b.ratePending = true; return true; }
    try {
      const { rate, date } = await this.get(cur, b.bought);
      b.rate = rate; b.rateDate = date; b.priceEUR = Math.round(p * rate * 100) / 100; b.ratePending = false; return true;
    } catch (e) { console.warn(e); b.ratePending = true; return true; }
  },
  async fill() {
    if (this.busy || !navigator.onLine) return;
    const todo = DB.books.filter(b => b.ratePending && !b.eurManual);
    if (!todo.length) return;
    this.busy = true;
    for (const b of todo) { await this.apply(b); if (!b.ratePending) await DB.saveBook(b, true); }
    this.busy = false; Sync.soon();
  },
};

/* ================= ISBN ================= */
const ISBN = {
  clean: s => String(s || '').toUpperCase().replace(/[^0-9X]/g, ''),
  valid13: s => /^\d{13}$/.test(s) && [...s].reduce((a, c, i) => a + (+c) * (i % 2 ? 3 : 1), 0) % 10 === 0,
  valid10: s => /^\d{9}[\dX]$/.test(s) && [...s].reduce((a, c, i) => a + (c === 'X' ? 10 : +c) * (10 - i), 0) % 11 === 0,
  to13(s) {
    s = this.clean(s);
    if (s.length === 13) return s;
    if (s.length !== 10) return s;
    const b = '978' + s.slice(0, 9);
    const c = (10 - [...b].reduce((a, d, i) => a + (+d) * (i % 2 ? 3 : 1), 0) % 10) % 10;
    return b + c;
  },
  ok(s) { s = this.clean(s); return this.valid13(s) || this.valid10(s); },
  pretty(s) { return this.clean(s); },
  to10(s) {
    s = this.clean(s);
    if (s.length === 10) return s;
    if (s.length !== 13 || !s.startsWith('978')) return '';
    const core = s.slice(3, 12);
    const c = (11 - [...core].reduce((a, d, i) => a + (+d) * (10 - i), 0) % 11) % 11;
    return core + (c === 10 ? 'X' : String(c));
  },
  /** zoekt titel, auteur… op bij Google Books en Open Library (met ISBN-13 én ISBN-10) */
  async lookup(raw) {
    const isbn = this.to13(raw), isbn10 = this.to10(isbn); const out = {};
    const set = (k, v) => { if (v != null && v !== '' && !out[k]) out[k] = String(v); };
    const year = s => { const m = String(s || '').match(/(1[4-9]|20)\d\d/); return m ? m[0] : ''; };
    const G = { nl: 'nl', en: 'en', fr: 'fr', de: 'de' }, O = { dut: 'nl', eng: 'en', fre: 'fr', ger: 'de', fra: 'fr', deu: 'de', nld: 'nl' };
    const full = () => out.title && out.author && out.publisher && out.year && out.pages && out.lang;
    const getJSON = async (url, tries = 2) => {
      for (let i = 0; i < tries; i++) {
        try { const r = await fetch(url); if (r.ok) return await r.json(); if (r.status !== 429 && r.status < 500) return null; } catch (e) { console.warn(url, e); }
        await new Promise(r => setTimeout(r, 700));
      }
      return null;
    };
    // 1. Google Books
    for (const q of [isbn, isbn10].filter(Boolean)) {
      if (out.title) break;
      const j = await getJSON(`https://www.googleapis.com/books/v1/volumes?q=isbn:${q}`);
      const v = j && j.items && j.items[0] && j.items[0].volumeInfo;
      if (v) {
        set('title', v.title ? v.title + (v.subtitle ? ': ' + v.subtitle : '') : '');
        set('author', (v.authors || []).join(', '));
        set('publisher', v.publisher); set('year', year(v.publishedDate));
        set('pages', v.pageCount || '');
        if (v.language) set('lang', G[v.language] || 'xx');
      }
    }
    // 2. Open Library (boekgegevens)
    if (!full()) {
      const keys = [isbn, isbn10].filter(Boolean).map(k => 'ISBN:' + k).join(',');
      const j = await getJSON(`https://openlibrary.org/api/books?bibkeys=${keys}&format=json&jscmd=data`);
      const v = j && (j['ISBN:' + isbn] || (isbn10 && j['ISBN:' + isbn10]));
      if (v) {
        set('title', v.title ? v.title + (v.subtitle ? ': ' + v.subtitle : '') : '');
        set('author', (v.authors || []).map(a => a.name).join(', '));
        set('publisher', (v.publishers || []).map(p => p.name).join(', '));
        set('year', year(v.publish_date)); set('pages', v.number_of_pages || '');
      }
    }
    // 3. Open Library (zoeken: vindt soms boeken die de andere niet hebben)
    if (!full()) {
      const j = await getJSON(`https://openlibrary.org/search.json?isbn=${isbn}&fields=title,subtitle,author_name,publisher,publish_year,first_publish_year,number_of_pages_median,language&limit=1`);
      const v = j && j.docs && j.docs[0];
      if (v) {
        set('title', v.title ? v.title + (v.subtitle ? ': ' + v.subtitle : '') : '');
        set('author', (v.author_name || []).join(', '));
        set('publisher', (v.publisher || [])[0]);
        set('year', (v.publish_year || []).sort()[0] || v.first_publish_year || '');
        set('pages', v.number_of_pages_median || '');
        if (v.language && v.language.length === 1) set('lang', O[v.language[0]] || 'xx');
      }
    }
    // 4. taal via de editie bij Open Library
    if (!out.lang && out.title) {
      for (const q of [isbn, isbn10].filter(Boolean)) {
        const e = await getJSON(`https://openlibrary.org/isbn/${q}.json`, 1);
        const l = e && e.languages && e.languages[0] && e.languages[0].key.split('/').pop();
        if (l) { set('lang', O[l] || 'xx'); break; }
      }
    }
    return out;
  },
};

/* ================= ui-bouwstenen ================= */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2800);
}
function topbar(title, { back = '#/', right = '' } = {}) {
  return `<header class="topbar bordeaux">
    <div class="tb-side">${back ? `<a class="iconbtn" href="${back}" aria-label="Terug">${I.back}</a>` : ''}</div>
    <h1>${esc(title)}</h1><div class="tb-side right">${right}</div><div class="tooling"></div></header>`;
}
function openSheet(html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop"></div><div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  const bd = $('.backdrop', root), sh = $('.sheet', root);
  requestAnimationFrame(() => { bd.classList.add('show'); sh.classList.add('show'); });
  const close = () => { bd.classList.remove('show'); sh.classList.remove('show'); setTimeout(() => { if (root.contains(sh)) root.innerHTML = ''; }, 280); };
  bd.onclick = () => { close(); sh.dispatchEvent(new Event('dismiss')); };
  onMount && onMount(sh, close);
  return close;
}
function confirmSheet(title, text, okLabel, danger = true, noLabel = 'Annuleren') {
  return new Promise(res => {
    openSheet(`<div class="sh"><h2>${esc(title)}</h2></div>
      <p class="sheet-text">${esc(text)}</p>
      <div class="btn-row"><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(okLabel)}</button>
      <button class="btn secondary" data-no>${esc(noLabel)}</button></div>`, (sh, c) => {
      $('[data-ok]', sh).onclick = () => { c(); res(true); };
      $('[data-no]', sh).onclick = () => { c(); res(false); };
      sh.addEventListener('dismiss', () => res(false));
    });
  });
}
function promptSheet(title, label, value = '', okLabel = 'Bewaar') {
  return new Promise(res => {
    openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${esc(title)}</h2><button data-ok class="b">${esc(okLabel)}</button></div>
      <form class="form" data-f><div class="group"><label class="field"><span>${esc(label)}</span><input name="v" value="${esc(value)}" autocomplete="off"></label></div></form>`, (sh, c) => {
      const inp = $('input', sh); setTimeout(() => inp.focus(), 300);
      const ok = e => { e && e.preventDefault(); const v = inp.value.trim(); c(); res(v || null); };
      $('[data-f]', sh).onsubmit = ok; $('[data-ok]', sh).onclick = ok;
      $('[data-x]', sh).onclick = () => { c(); res(null); };
      sh.addEventListener('dismiss', () => res(null));
    });
  });
}
function shareOrDownload(blob, fname) {
  // Op gsm/tablet: deelmenu (mail, Bestanden, AirDrop…). Op de pc: gewoon downloaden.
  const file = new File([blob], fname, { type: blob.type });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    return navigator.share({ files: [file], title: fname }).catch(e => { if (e.name !== 'AbortError') dl(); });
  }
  dl();
  function dl() {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
const safeName = s => s.replace(/[\\/:*?"<>|&#']/g, '-');
function loadScript(src) {
  loadScript.p = loadScript.p || {};
  return loadScript.p[src] = loadScript.p[src] || new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loadScript.p[src]; rej(new Error('Kon ' + src + ' niet laden')); };
    document.head.appendChild(s);
  });
}

/* ---------- foto groot bekijken (tik = inzoomen) ---------- */
async function showPhoto(ref, label) {
  const lb = $('#lightbox');
  lb.innerHTML = `<div class="lb-top"><span>${esc(label || '')}</span><button class="iconbtn" data-x aria-label="Sluiten">${I.x}</button></div>
    <div class="lb-scroll"><img alt="" src="${ref.thumb || 'icons/placeholder.jpg'}"></div><p class="lb-hint">Tik op de foto om in of uit te zoomen</p>`;
  lb.hidden = false; requestAnimationFrame(() => lb.classList.add('show'));
  const img = $('img', lb), sc = $('.lb-scroll', lb);
  const close = () => { lb.classList.remove('show'); setTimeout(() => { lb.hidden = true; lb.innerHTML = ''; }, 220); };
  $('[data-x]', lb).onclick = close;
  img.onclick = e => {
    const r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    sc.classList.toggle('zoom');
    if (sc.classList.contains('zoom')) requestAnimationFrame(() => { sc.scrollLeft = img.offsetWidth * fx - sc.clientWidth / 2; sc.scrollTop = img.offsetHeight * fy - sc.clientHeight / 2; });
  };
  const u = await Files.url(ref);
  if (u && !lb.hidden) img.src = u;
  else if (!u && !navigator.onLine) $('.lb-hint', lb).textContent = 'Offline: je ziet een kleine versie van de foto';
}

/* ================= afbeeldingen ================= */
function readImage(file, max = 1100, q = 0.84) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Afbeelding kon niet gelezen worden')); };
    img.src = url;
  });
}
function imgSize(src) {
  return new Promise(res => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res(null); i.src = src; });
}
