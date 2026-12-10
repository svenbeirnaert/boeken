/* Bibliotheca Halcón – back-up, voorbeeldgegevens, router, aanmelden en opstart */
'use strict';

/* ================= back-up ================= */
async function exportBackup() {
  const data = JSON.stringify({ app: 'bibliotheca', version: 1, exported: new Date().toISOString(), books: DB.books, items: DB.items });
  await shareOrDownload(new Blob([data], { type: 'application/json' }), `Bibliotheca-backup-${todayISO()}.json`);
}
async function importBackup(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'bibliotheca') throw new Error();
    if (!await confirmSheet('Back-up terugzetten?', `${plural(d.books.length, 'boek', 'boeken')} en ${(d.items || []).length} andere gegevens worden toegevoegd of bijgewerkt. (De foto's op volle grootte zitten niet in de back-up; die blijven online bewaard. De kleine foto's wel.)`, 'Terugzetten', false)) return;
    for (const b of d.books) await DB.saveBook(b, true);
    for (const x of d.items || []) await DB.saveItem(x, true);
    Sync.soon(); toast('Back-up teruggezet'); render();
  } catch { toast('Dit is geen geldig back-upbestand van Bibliotheca'); }
}

/* ================= voorbeeldgegevens (enkel zonder online opslag, voor testen) ================= */
async function seedDemo() {
  await ensureCats();
  const C = n => catId(n);
  const demo = [
    ['H is for Hawk', 'Helen Macdonald', 'Jonathan Cape', 'en', C('Valkerij'), '2014', '1', '9780224097000', '300', 'Zeer goed', '2015-03-14', 'Waterstones Londen', '20', 'GBP', 'Gesigneerd door de auteur'],
    ['Falconry & Hawking', 'Phillip Glasier', 'Batsford', 'en', C('Valkerij'), '1998', '3', '9780713484076', '352', 'Goed', '2019-06-02', 'Abebooks', '35.5', 'USD', ''],
    ['De valkerij in de Nederlanden', 'Ludo Van Bauwel', 'Lannoo', 'nl', C('Valkerij'), '1985', '1', '', '210', 'Matig', '1996-05-04', 'Rommelmarkt Gent', '8', 'EUR', 'Stofomslag beschadigd'],
    ['Der Wanderfalke', 'Theodor Mebs', 'Kosmos', 'de', C('Natuur'), '1989', '2', '9783440059547', '180', 'Goed', '2021-09-18', 'Antiquariat Köln', '14', 'EUR', ''],
    ['Collins Vogelgids', 'Lars Svensson', 'Tirion', 'nl', C('Vogelgids'), '2019', '6', '9789043921213', '448', 'Nieuw', '2022-12-24', 'Standaard Boekhandel', '34.99', 'EUR', 'Cadeau van Kerstmis'],
    ['Traité de fauconnerie et autourserie', 'Alfred Belvallette', 'Pairault', 'fr', C('Valkerij'), '1903', '1', '', '260', 'Matig', '', 'Bouquiniste Paris', '', 'EUR', 'Oude druk, enkele vlekken'],
    ['The Peregrine', 'J. A. Baker', 'NYRB Classics', 'en', C('Natuur'), '2005', '', '9781590171332', '208', 'Goed', '2018-08-10', 'Amazon', '15.95', 'USD', ''],
    ['De jacht in de kunst', 'Marc Peeters', 'Mercatorfonds', 'nl', C('Kunst'), '2001', '1', '', '320', 'Zeer goed', '2003-02-01', 'Mercatorfonds', '59', 'EUR', ''],
  ];
  const hue = [12, 30, 350, 200, 120, 40, 0, 280];
  let i = 0;
  for (const [title, author, publisher, lang, cat, year, edition, isbn, pages, condition, bought, shop, price, currency, note] of demo) {
    const c = document.createElement('canvas'); c.width = 200; c.height = 300; const x = c.getContext('2d');
    x.fillStyle = `hsl(${hue[i]},45%,${28 + i * 3}%)`; x.fillRect(0, 0, 200, 300);
    x.strokeStyle = '#d9b65c'; x.lineWidth = 3; x.strokeRect(12, 12, 176, 276);
    x.fillStyle = '#f1d98a'; x.font = 'bold 20px Georgia'; x.textAlign = 'center';
    title.split(' ').reduce((l, w) => { const t = l.length && (l[l.length - 1] + ' ' + w).length < 14 ? (l[l.length - 1] += ' ' + w, l) : (l.push(w), l); return t; }, []).forEach((l, j) => x.fillText(l, 100, 90 + j * 26));
    x.font = 'italic 14px Georgia'; x.fillText(author, 100, 250);
    const b = { id: uid(), kind: 'book', title, author, publisher, lang, cat, year, edition, isbn, pages, condition, bought, shop, price, currency, priceEUR: null, eurManual: false, note, createdAt: Date.now() - (10 - i) * 864e5, cover: { thumb: c.toDataURL('image/jpeg', 0.75) }, back: null };
    if (currency === 'EUR' && price) b.priceEUR = num(price);
    if (currency !== 'EUR') { b.rate = currency === 'GBP' ? 1.27 : 0.91; b.rateDate = bought; b.priceEUR = Math.round(num(price) * b.rate * 100) / 100; }
    await DB.saveBook(b, true); i++;
  }
}

/* ================= router =================
   Op de iPhone als app op het beginscherm verandert de app het adres (#…) NIET:
   iOS trekt daar bij elke adreswijziging de cameratoestemming in. De pagina wordt dan in het geheugen bijgehouden. */
const MEMROUTE = navigator.standalone === true;
let memHash = location.hash || '#/';
const curHash = () => MEMROUTE ? memHash : location.hash;
function go(hash, replace) {
  if (MEMROUTE) { memHash = hash; render(); return; }
  if (location.hash !== hash) state.skipGuard = true;
  replace ? location.replace(hash) : (location.hash = hash); if (location.hash === hash) render();
}
const isDirty = () => !!(state.guard && state.guard());
const askLeave = () => confirmSheet('Wijzigingen niet bewaard', 'Je hebt iets gewijzigd maar nog niet bewaard. Wil je deze pagina verlaten zonder te bewaren?', 'Niet bewaren', true, 'Verder bewerken');
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a) return;
  const target = a.getAttribute('href');
  if (MEMROUTE) {
    e.preventDefault(); e.stopPropagation();
    if (!a.closest('.sheet') && isDirty()) askLeave().then(ok => { if (ok) { state.guard = null; go(target); } });
    else go(target);
    return;
  }
  if (a.closest('.sheet') || !isDirty()) return;
  e.preventDefault(); e.stopPropagation();
  askLeave().then(ok => { if (ok) { state.guard = null; state.skipGuard = true; location.hash = target; } });
}, true);
window.addEventListener('beforeunload', e => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });
let lastHash = location.hash;
function render(keepScroll) {
  if (Sync.enabled && !Sync.user) { $('#sheet-root').innerHTML = ''; return viewLogin(); }
  const h = curHash().replace(/^#\/?/, '').split('?')[0].split('/');
  const y = scrollY;
  $('#sheet-root').innerHTML = '';
  state.guard = null;
  switch (h[0]) {
    case 'nieuw': viewEdit(null); break;
    case 'boek': h[2] === 'bewerk' ? viewEdit(h[1]) : viewBook(h[1]); break;
    case 'lijst': viewExport(); break;
    case 'categorieen': viewCats(); break;
    default: viewHome();
  }
  window.scrollTo(0, keepScroll === true ? y : 0);
}
window.addEventListener('hashchange', () => {
  if (MEMROUTE) return;
  if (!state.skipGuard && isDirty()) {
    const target = location.hash;
    history.replaceState(null, '', lastHash || '#/');
    askLeave().then(ok => { if (ok) { state.guard = null; state.skipGuard = true; location.hash = target; } });
    return;
  }
  state.skipGuard = false; lastHash = location.hash; render();
});

function viewLogin() {
  app.innerHTML = `<section class="hero bordeaux login"><img src="icons/logo-gold.png" alt="Bibliotheca Halcón"><div class="tooling"></div></section>
  <main><form class="form" id="lf" autocomplete="on">
    <div class="section-title">Aanmelden</div>
    <div class="group">
      <label class="field"><span>E-mailadres</span><input name="email" type="email" autocomplete="username" autocapitalize="none" required></label>
      <label class="field"><span>Wachtwoord</span><input name="password" type="password" autocomplete="current-password" required></label>
    </div>
    <div class="btn-row"><button class="btn primary" type="submit" id="lb">Aanmelden</button></div>
    <p class="hint center" style="margin-top:14px">Zelfde e-mailadres en wachtwoord als in Valkerij Halcón.<br>Je hoeft dit maar één keer te doen op elk toestel.<br><br><small>${APP_CREDIT}</small></p>
  </form></main>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, btn = $('#lb'); btn.disabled = true; btn.textContent = 'Even geduld…';
    try {
      await Sync.signIn(f.email.value.trim(), f.password.value);
      btn.textContent = 'Gegevens ophalen…';
      await Sync.run(); await ensureCats(); go('#/', true); render(); startSyncLoop();
    } catch (err) {
      toast(/Invalid login/i.test(err.message) ? 'E-mail of wachtwoord klopt niet' : 'Aanmelden mislukt – ben je online?');
      btn.disabled = false; btn.textContent = 'Aanmelden';
    }
  };
}

let loopStarted = false;
function startSyncLoop() {
  if (loopStarted || !Sync.user) return; loopStarted = true;
  setInterval(() => Sync.run(), 60000);
  window.addEventListener('online', () => Sync.run());
  window.addEventListener('offline', () => Sync.setStatus('offline'));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Sync.run(); });
  Sync.sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { Sync.user = null; render(); } });
}

(async () => {
  await DB.open(); await DB.load(); await Files.count();
  Sync.init(); await Sync.session().catch(() => null);
  if (!Sync.enabled) { await ensureCats(); if (!DB.books.length && new URLSearchParams(location.search).has('demo')) await seedDemo(); }
  render();
  if (Sync.user) { startSyncLoop(); Sync.run().then(ensureCats).then(migrateMagazines).then(m => { if (m) render(true); }); }
  else if (await migrateMagazines()) render(true);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !CFG.noServiceWorker) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
