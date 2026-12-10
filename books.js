/* Bibliotheca Halcón – boekenlijst, boekpagina, bewerken, scannen, categorieën, menu */
'use strict';
const app = $('#app');
let state = { f: Object.assign({ q: '', type: 'book', cat: '', lang: '', sort: 'title', dir: 1, mode: 'grid' }, JSON.parse(localStorage.getItem(LS + 'filter') || '{}'), { q: '' }) };
const saveFilter = () => { const { q, ...f } = state.f; localStorage.setItem(LS + 'filter', JSON.stringify(f)); };

/* ================= sorteren & filteren ================= */
const SORTS = [['title', 'Titel'], ['author', 'Auteur'], ['cat', 'Categorie'], ['lang', 'Taal'], ['year', 'Jaar van uitgave'], ['publisher', 'Uitgeverij'], ['bought', 'Aankoopdatum'], ['shop', 'Waar gekocht'], ['priceEUR', 'Prijs in euro'], ['condition', 'Staat'], ['added', 'Laatst toegevoegd']];
const ARTICLES = /^(de|het|een|the|an?|der|die|das|ein|eine|le|la|les|un|une|l')\s+|^l'/i;
const titleKey = t => String(t || '').trim().replace(ARTICLES, '').trim();
function authorKey(a) {
  // sorteren op familienaam van de eerste auteur: "Helen Macdonald" → "Macdonald Helen"; "Macdonald, Helen" blijft zo
  const first = String(a || '').split(/;| & | en | and /)[0].trim();
  if (!first) return '';
  const parts = first.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length >= 2 && parts[0].split(/\s+/).length <= 2 && parts[1].split(/\s+/).length <= 3 && !/\s/.test(parts[0].replace(/^(van|von|de|der|den|du|le|la)\s+/i, ''))) return parts[0] + ' ' + parts[1];
  const w = parts[0].split(/\s+/); if (w.length < 2) return parts[0];
  // tussenvoegsels: "Ludo Van Bauwel" → onder V (Belgisch), "Jan van der Berg" → onder B (Nederlands)
  let i = w.length - 2; while (i >= 1 && /^(van|von|de|der|den|du|le|la|ten|ter|d'|op|in|'t)$/i.test(w[i])) i--;
  const parts2 = w.slice(i + 1, -1), last = w[w.length - 1], given = w.slice(0, i + 1).join(' ');
  return parts2.length && /^[A-Z]/.test(parts2[0]) ? `${parts2.join(' ')} ${last} ${given}` : `${last} ${given} ${parts2.join(' ')}`.trim();
}
function sortVal(b, k) {
  switch (k) {
    case 'title': return titleKey(b.title);
    case 'author': return authorKey(b.author);
    case 'cat': return catName(b.cat);
    case 'type': return TT(b).One;
    case 'lang': return langName(b.lang);
    case 'year': return num(b.year);
    case 'pages': return num(b.pages);
    case 'edition': return num(b.edition);
    case 'priceEUR': return b.priceEUR == null ? null : +b.priceEUR;
    case 'price': return num(b.price);
    case 'condition': { const i = CONDITIONS.indexOf(b.condition); return i < 0 ? null : i; }
    case 'added': return b.createdAt || 0;
    default: return b[k] ?? '';
  }
}
function sortBooks(list, k, dir = 1) {
  const empty = v => v == null || v === '';
  return list.map(b => [sortVal(b, k), b]).sort(([va, a], [vb, b]) => {
    if (empty(va) !== empty(vb)) return empty(va) ? 1 : -1;
    let c = 0;
    if (!empty(va)) c = typeof va === 'number' && typeof vb === 'number' ? va - vb : coll.compare(String(va), String(vb));
    return c * dir || coll.compare(titleKey(a.title), titleKey(b.title));
  }).map(x => x[1]);
}
function filterBooks(f) {
  const words = String(f.q || '').split(/\s+/).map(norm).filter(Boolean);
  return DB.books.filter(b => {
    if (f.type && typeOf(b) !== f.type) return false;
    if (f.cat && b.cat !== f.cat) return false;
    if (f.lang && b.lang !== f.lang) return false;
    if (!words.length) return true;
    const hay = norm([b.title, b.author, b.publisher, b.isbn, b.note, b.shop, catName(b.cat), langName(b.lang), b.year].join(' '));
    return words.every(w => hay.includes(w));
  });
}
function filterLabel(f) {
  return [f.cat ? catName(f.cat) : '', f.lang ? langName(f.lang) : '', f.q ? `“${f.q}”` : ''].filter(Boolean).join(' · ');
}
const plural = (n, one, more) => `${fmtNum(n)} ${n === 1 ? one : more}`;
function setThumbs(root) {
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fill(e.target); io.unobserve(e.target); } }), { rootMargin: '400px' }) : null;
  function fill(img) { const b = DB.book(img.dataset.th); img.src = (b && b.cover && b.cover.thumb) || 'icons/placeholder.jpg'; }
  $$('img[data-th]', root).forEach(img => io ? io.observe(img) : fill(img));
}

/* ================= boekenlijst (startpagina) ================= */
function viewHome() {
  const f = state.f; f.type = f.type === 'mag' ? 'mag' : 'book';
  const T = TYPES[f.type], nOf = t => DB.books.filter(b => typeOf(b) === t).length, all = nOf(f.type);
  app.innerHTML = `
    <section class="hero bordeaux">
      <img src="icons/logo-gold.png" alt="Bibliotheca Halcón">
      <div class="actions">${Sync.user ? `<span id="syncdot" class="syncdot ${Sync.status}"></span>` : ''}<button class="iconbtn" id="menu" aria-label="Menu">${I.more}</button></div>
      <div class="tooling"></div>
    </section>
    <div class="tabs">${['book', 'mag'].map(t => `<button data-t="${t}" class="${f.type === t ? 'on' : ''}">${TYPES[t].More}<span>${fmtNum(nOf(t))}</span></button>`).join('')}</div>
    <div class="toolbar">
      <label class="search">${I.search}<input id="q" type="search" placeholder="Zoek in ${T.more}: titel, auteur, ISBN…" value="${esc(f.q)}" autocomplete="off"></label>
      <div class="filters">
        <select id="fcat" class="pill ${f.cat ? 'on' : ''}"><option value="">Alle categorieën</option>${cats().map(c => `<option value="${c.id}" ${f.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <select id="flang" class="pill ${f.lang ? 'on' : ''}"><option value="">Alle talen</option>${LANGS.map(([c, n]) => `<option value="${c}" ${f.lang === c ? 'selected' : ''}>${n}</option>`).join('')}</select>
      </div>
      <div class="sortrow">
        <span id="count" class="count"></span>
        <select id="fsort" class="pill small" aria-label="Sorteren op">${SORTS.map(([k, n]) => `<option value="${k}" ${f.sort === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <button class="tbtn" id="fdir" aria-label="Volgorde omkeren">${f.dir > 0 ? I.sortAsc : I.sortDesc}</button>
        <button class="tbtn" id="fmode" aria-label="Weergave">${f.mode === 'grid' ? I.list : I.grid}</button>
      </div>
    </div>
    <main class="lib"><div id="results"></div></main>
    <button class="fab" id="add">${I.plus} ${T.One}</button>`;
  const results = () => {
    const list = sortBooks(filterBooks(f), f.sort, f.dir);
    $('#count').textContent = list.length === all ? plural(all, T.one, T.more) : `${fmtNum(list.length)} van ${plural(all, T.one, T.more)}`;
    const r = $('#results');
    if (!all) r.innerHTML = `<div class="empty">${ORN}<h2>Nog geen ${T.more}</h2><p>Tik op <b>${T.One}</b> om het eerste ${T.one} toe te voegen. Met de scanner vul je titel, auteur en uitgeverij vanzelf in.</p></div>`;
    else if (!list.length) r.innerHTML = `<div class="empty"><p>Geen ${T.more} gevonden.</p><button class="btn secondary inline" id="clr">Filter wissen</button></div>`;
    else if (f.mode === 'grid') r.innerHTML = `<div class="shelf">${list.map(b => `<a class="bk" href="#/boek/${b.id}">
        <div class="cv"><img data-th="${b.id}" alt=""></div>
        <b>${esc(b.title || 'Zonder titel')}</b><span>${esc(b.author || '')}</span><small>${esc([b.year, b.edition ? b.edition + 'e druk' : ''].filter(Boolean).join(' · '))}</small></a>`).join('')}</div>`;
    else r.innerHTML = `<div class="rows">${list.map(b => `<a class="brow" href="#/boek/${b.id}"><img data-th="${b.id}" alt="">
        <div class="bm"><b>${esc(b.title || 'Zonder titel')}</b><span>${esc(b.author || '')}</span>
        <small>${esc([catName(b.cat), langName(b.lang), b.year].filter(Boolean).join(' · '))}</small></div>${I.chev}</a>`).join('')}</div>`;
    setThumbs(r);
    const c = $('#clr'); if (c) c.onclick = () => { Object.assign(f, { q: '', cat: '', lang: '' }); saveFilter(); viewHome(); };
  };
  results();
  let t; $('#q').oninput = e => { f.q = e.target.value; clearTimeout(t); t = setTimeout(results, 120); };
  $('#fcat').onchange = e => { f.cat = e.target.value; saveFilter(); e.target.classList.toggle('on', !!f.cat); results(); };
  $('#flang').onchange = e => { f.lang = e.target.value; saveFilter(); e.target.classList.toggle('on', !!f.lang); results(); };
  $('#fsort').onchange = e => { f.sort = e.target.value; f.dir = f.sort === 'added' ? -1 : 1; saveFilter(); $('#fdir').innerHTML = f.dir > 0 ? I.sortAsc : I.sortDesc; results(); };
  $('#fdir').onclick = () => { f.dir = -f.dir; saveFilter(); $('#fdir').innerHTML = f.dir > 0 ? I.sortAsc : I.sortDesc; results(); };
  $('#fmode').onclick = () => { f.mode = f.mode === 'grid' ? 'list' : 'grid'; saveFilter(); $('#fmode').innerHTML = f.mode === 'grid' ? I.list : I.grid; results(); };
  $('#add').onclick = () => go('#/nieuw');
  $$('.tabs [data-t]').forEach(x => x.onclick = () => { if (f.type === x.dataset.t) return; f.type = x.dataset.t; saveFilter(); viewHome(); });
  $('#menu').onclick = homeMenu;
}

function homeMenu() {
  openSheet(`<div class="sh"><h2>Menu</h2><button data-x>Sluit</button></div>
    <div class="group">
      <a class="menu-item" href="#/lijst">${I.doc} Lijst maken (PDF of Excel)</a>
      <a class="menu-item" href="#/categorieen">${I.tag} Categorieën</a>
    </div>
    <div class="group">
      <button class="menu-item" data-exp>${I.download} Back-up maken</button>
      <label class="menu-item">${I.upload} Back-up terugzetten<input type="file" accept=".json,application/json" hidden data-imp></label>
    </div>
    ${Sync.user ? `<div class="group"><button class="menu-item" data-sync>${I.restore} Nu synchroniseren</button><button class="menu-item" data-out>${I.upload} Afmelden</button></div>` : ''}
    <div class="group"><a class="menu-item" href="../halcon/">${I.falcon} Valkerij Halcón openen</a></div>
    ${!Sync.enabled && !DB.books.length ? `<div class="group"><button class="menu-item" data-demo>${I.book} Voorbeeldgegevens laden</button></div>` : ''}
    <p class="hint center">${esc(Sync.label())}${Sync.user ? `<br>${esc(Sync.user.email)}` : ''}<br>Bibliotheca Halcón · versie ${APP_VERSION}<br>${APP_CREDIT}</p>`, (sh, close) => {
    $('[data-x]', sh).onclick = close;
    $$('a.menu-item', sh).forEach(a => a.addEventListener('click', close));
    $('[data-exp]', sh).onclick = () => { close(); exportBackup(); };
    $('[data-imp]', sh).onchange = e => { close(); importBackup(e.target.files[0]); };
    const s = $('[data-sync]', sh); if (s) s.onclick = async () => { close(); toast('Synchroniseren…'); await Sync.run(); toast(Sync.status === 'ok' ? 'Gesynchroniseerd' : 'Synchroniseren mislukt'); render(true); };
    const o = $('[data-out]', sh); if (o) o.onclick = async () => {
      close(); if (!await confirmSheet('Afmelden?', 'De gegevens worden van dit toestel gewist; ze blijven online bewaard. Daarna moet je opnieuw aanmelden.', 'Afmelden')) return;
      await Sync.signOut(); render();
    };
    const d = $('[data-demo]', sh); if (d) d.onclick = async () => { close(); await seedDemo(); render(); };
  });
}

/* ================= boekpagina ================= */
function viewBook(id) {
  const b = DB.book(id);
  if (!b) return go('#/', true);
  const row = (k, v) => v === '' || v == null ? '' : `<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const ph = (f, label) => b[f] ? `<button class="ph" data-ph="${f}" aria-label="${label} groot bekijken"><img src="${b[f].thumb}" alt=""><span>${label}</span></button>`
    : `<div class="ph none"><img src="icons/placeholder.jpg" alt=""><span>${label}</span></div>`;
  const price = b.price !== '' && b.price != null ? fmtMoney(num(b.price), b.currency || 'EUR') : '';
  const eur = b.currency && b.currency !== 'EUR' && b.price !== '' && b.price != null
    ? (b.priceEUR != null ? fmtMoney(b.priceEUR) + (b.eurManual ? ' <small>(zelf ingevuld)</small>' : b.rate ? ` <small>(koers ${fmtD(b.rateDate)})</small>` : '') : b.ratePending ? '<small>wordt berekend zodra je online bent</small>' : '<small>niet gekend</small>') : '';
  const sec = (title, rows) => rows.trim() ? `<div class="group"><h3>${title}</h3>${rows}</div>` : '';
  app.innerHTML = topbar(TT(b).One, { back: '#/', right: `<a class="textbtn" href="#/boek/${id}/bewerk">Bewerk</a>` }) + `<main>
    <div class="covers">${ph('cover', 'Kaft')}${ph('back', 'Achterkant')}</div>
    <h2 class="b-title">${esc(b.title || 'Zonder titel')}</h2>
    ${b.author ? `<p class="b-author">${esc(b.author)}</p>` : ''}
    ${ORN}
    ${sec('Uitgave', row('Uitgeverij', esc(b.publisher)) + row('Jaar van uitgave', esc(b.year)) + row('Druk', b.edition ? esc(b.edition) + 'e druk' : '') +
      row('Taal', esc(langName(b.lang))) + row('Categorie', esc(catName(b.cat))) + row('ISBN', esc(b.isbn)) + row("Aantal pagina's", esc(b.pages)) + row('Staat', esc(b.condition)))}
    ${sec('Aankoop', row('Aankoopdatum', fmtD(b.bought)) + row('Waar gekocht', esc(b.shop)) + row('Prijs', price) + row('In euro', eur))}
    ${b.note ? `<div class="group"><h3>Opmerking</h3><div class="notes">${esc(b.note)}</div></div>` : ''}
    <a class="btn primary" href="#/boek/${id}/bewerk">${I.edit} Bewerken</a>
  </main>`;
  $$('[data-ph]').forEach(x => x.onclick = () => showPhoto(b[x.dataset.ph], x.dataset.ph === 'cover' ? 'Kaft' : 'Achterkant'));
}

/* ================= bewerken / nieuw boek ================= */
function duplicatesOf(b) {
  const i = b.isbn && ISBN.ok(b.isbn) ? ISBN.to13(b.isbn) : '', t = norm(b.title), a = norm(b.author);
  return DB.books.filter(x => x.id !== b.id && ((i && x.isbn && ISBN.to13(x.isbn) === i) || (t && norm(x.title) === t && a === norm(x.author))));
}
function dupSheet(dups, text) {
  return new Promise(res => {
    openSheet(`<div class="sh"><h2>Dit boek heb je al</h2></div>
      <p class="sheet-text">${esc(text)}</p>
      <div class="rows">${dups.map(b => `<button class="brow" data-see="${b.id}"><img src="${(b.cover && b.cover.thumb) || 'icons/placeholder.jpg'}" alt="">
        <div class="bm"><b>${esc(b.title)}</b><span>${esc(b.author || '')}</span><small>${esc([b.year, b.edition ? b.edition + 'e druk' : '', langName(b.lang)].filter(Boolean).join(' · '))}</small></div>${I.chev}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn primary" data-ok>Toch verdergaan</button><button class="btn secondary" data-no>Annuleren</button></div>`, (sh, c) => {
      $('[data-ok]', sh).onclick = () => { c(); res('go'); };
      $('[data-no]', sh).onclick = () => { c(); res('cancel'); };
      $$('[data-see]', sh).forEach(x => x.onclick = () => { c(); res('see:' + x.dataset.see); });
      sh.addEventListener('dismiss', () => res('cancel'));
    });
  });
}

function viewEdit(id) {
  const isNew = !id;
  const orig = isNew ? null : DB.book(id);
  if (!isNew && !orig) return go('#/', true);
  const b = isNew
    ? { id: uid(), kind: 'book', type: state.f.type === 'mag' ? 'mag' : 'book', title: '', author: '', publisher: '', lang: '', cat: state.f.cat || '', year: '', edition: '', isbn: '', pages: '', condition: '', bought: '', shop: '', price: '', currency: 'EUR', priceEUR: null, eurManual: false, note: '', cover: null, back: null, createdAt: Date.now() }
    : JSON.parse(JSON.stringify(orig));
  const publishers = [...new Set(DB.books.map(x => x.publisher).filter(Boolean))].sort(coll.compare);
  const shops = [...new Set(DB.books.map(x => x.shop).filter(Boolean))].sort(coll.compare);
  const opt = (v, cur, label = v) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
  const phPick = f => `<div class="pick" data-pick="${f}">
      <label class="pv">${b[f] ? `<img src="${b[f].thumb}" alt="">` : `<span class="add">${I.camera}<b>${f === 'cover' ? 'Kaft' : 'Achterkant'}</b></span>`}
        <input type="file" accept="image/*" hidden></label>
      <div class="pl">${b[f] ? `<button type="button" class="crop" data-crop="${f}">Bijsnijden</button><button type="button" class="rm" data-rm="${f}">Wissen</button>` : `<span>${f === 'cover' ? 'Kaft' : 'Achterkant'}</span>`}</div></div>`;
  app.innerHTML = topbar(isNew ? (typeOf(b) === 'mag' ? 'Nieuw tijdschrift' : 'Nieuw boek') : TT(b).One + ' bewerken', { back: isNew ? '#/' : `#/boek/${id}`, right: '<button class="textbtn" data-save>Bewaar</button>' }) + `<main>
    <form class="form" id="bf" autocomplete="off">
      <button type="button" class="btn scan" id="scan">${I.barcode} ${isNew ? 'Scan streepjescode (ISBN)' : 'Opnieuw scannen'}</button>
      <div class="picks">${phPick('cover')}${phPick('back')}</div>
      <div class="group"><h3>Gegevens</h3>
        <div class="field"><span>Hoort bij</span><div class="seg" id="btype"><button type="button" data-bt="book" class="${typeOf(b) === 'book' ? 'on' : ''}">Boeken</button><button type="button" data-bt="mag" class="${typeOf(b) === 'mag' ? 'on' : ''}">Tijdschriften</button></div></div>
        <label class="field"><span>Titel *</span><textarea name="title" rows="1" class="grow">${esc(b.title)}</textarea></label>
        <label class="field"><span>Auteur(s)</span><input name="author" value="${esc(b.author)}"></label>
        <label class="field"><span>Uitgeverij</span><input name="publisher" list="dl-pub" value="${esc(b.publisher)}"></label>
        <div class="field isbn"><span>ISBN</span><div class="inrow"><input name="isbn" inputmode="text" autocapitalize="characters" autocorrect="off" spellcheck="false" value="${esc(b.isbn)}" placeholder="13 of 10 tekens (soms eindigend op X)"><button type="button" class="mini-btn" id="lookup">${I.search} Opzoeken</button></div></div>
        <div class="two"><label class="field"><span>Jaar van uitgave</span><input name="year" inputmode="numeric" maxlength="4" value="${esc(b.year)}"></label>
          <label class="field"><span>Druk</span><input name="edition" inputmode="numeric" value="${esc(b.edition)}" placeholder="bv. 1"></label></div>
        <div class="two"><label class="field"><span>Taal</span><select name="lang"><option value="">–</option>${LANGS.map(([c, n]) => opt(c, b.lang, n)).join('')}</select></label>
          <label class="field"><span>Aantal pagina's</span><input name="pages" inputmode="numeric" value="${esc(b.pages)}"></label></div>
        <div class="two"><label class="field"><span>Categorie</span><select name="cat"><option value="">–</option>${cats().map(c => opt(c.id, b.cat, c.name)).join('')}<option value="__new">+ Nieuwe categorie…</option></select></label>
          <label class="field"><span>Staat</span><select name="condition"><option value="">–</option>${CONDITIONS.map(c => opt(c, b.condition)).join('')}</select></label></div>
      </div>
      <div class="group"><h3>Aankoop</h3>
        <div class="two"><label class="field"><span>Aankoopdatum</span><input name="bought" type="date" value="${esc(b.bought)}" max="${todayISO()}"></label>
          <label class="field"><span>Waar gekocht</span><input name="shop" list="dl-shop" value="${esc(b.shop)}"></label></div>
        <div class="two"><label class="field"><span>Prijs</span><input name="price" inputmode="decimal" value="${esc(b.price)}" placeholder="0,00"></label>
          <label class="field"><span>Munt</span><select name="currency">${Object.keys(CURRENCIES).map(c => opt(c, b.currency || 'EUR', `${CURRENCIES[c]} ${CUR_NAMES[c]}`)).join('')}</select></label></div>
        <div class="field eur" id="eurbox" hidden><span>Prijs in euro</span><div class="inrow"><input name="priceEUR" inputmode="decimal" value="${b.priceEUR != null ? String(b.priceEUR).replace('.', ',') : ''}"><button type="button" class="mini-btn" id="eurauto" hidden>Automatisch</button></div><small id="eurinfo" class="fh"></small></div>
      </div>
      <div class="group"><h3>Opmerking</h3>
        <label class="field"><textarea name="note" rows="3" class="grow" placeholder="bv. gesigneerd, met stofomslag…">${esc(b.note)}</textarea></label>
      </div>
      <div class="btn-row"><button class="btn primary" type="submit">${I.check} Bewaren</button>
        ${isNew ? '' : `<button type="button" class="btn danger" id="del">${I.trash} ${TT(b).One} verwijderen</button>`}</div>
      <datalist id="dl-pub">${publishers.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
      <datalist id="dl-shop">${shops.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    </form></main>`;
  const F = $('#bf');
  const FIELDS = ['title', 'author', 'publisher', 'isbn', 'year', 'edition', 'lang', 'pages', 'cat', 'condition', 'bought', 'shop', 'price', 'currency', 'note'];
  const collect = () => { for (const k of FIELDS) b[k] = F[k].value.trim(); if (b.cat === '__new') b.cat = ''; return b; };
  $$('#btype [data-bt]').forEach(x => x.onclick = () => { b.type = x.dataset.bt; $$('#btype [data-bt]').forEach(y => y.classList.toggle('on', y === x)); });
  const snapshot = () => JSON.stringify({ ...collect(), type: typeOf(b), cover: b.cover && b.cover.local + (b.cover.path || ''), back: b.back && b.back.local + (b.back.path || ''), priceEUR: b.priceEUR, eurManual: b.eurManual });
  const initial = snapshot();
  state.guard = () => snapshot() !== initial;
  $$('textarea.grow', F).forEach(t => { const g = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }; t.addEventListener('input', g); requestAnimationFrame(g); });

  /* ---- foto's ---- */
  const bindPick = f => {
    const box = $(`[data-pick="${f}"]`, F);
    $('input', box).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      e.target.value = '';
      try {
        const cropped = await cropPhoto(file, f === 'cover' ? 'Kaft bijsnijden' : 'Achterkant bijsnijden');
        if (!cropped) return;
        b[f] = await Files.fromPicked(cropped, b.id, f); box.outerHTML = phPick(f); bindPick(f);
      } catch (err) { toast(err.message); }
    };
    const cr = $('[data-crop]', box); if (cr) cr.onclick = async () => {
      try {
        let full = await Files.blob(b[f]);
        if (!full && b[f].thumb) {
          // grote foto niet (meer) beschikbaar: met de kleine versie werken
          toast(navigator.onLine ? 'De grote foto werd niet gevonden: neem best een nieuwe foto. Je snijdt nu de kleine versie bij.' : 'Offline: je snijdt de kleine versie bij');
          full = await (await fetch(b[f].thumb)).blob();
        }
        if (!full) { toast('De foto is niet beschikbaar'); return; }
        const cropped = await cropPhoto(full, f === 'cover' ? 'Kaft bijsnijden' : 'Achterkant bijsnijden');
        if (!cropped) return;
        b[f] = await Files.fromPicked(cropped, b.id, f); box.outerHTML = phPick(f); bindPick(f);
      } catch (err) { toast(err.message); }
    };
    const rm = $('[data-rm]', box); if (rm) rm.onclick = () => { b[f] = null; box.outerHTML = phPick(f); bindPick(f); };
  };
  bindPick('cover'); bindPick('back');

  /* ---- prijs in euro ---- */
  const eurBox = $('#eurbox'), eurIn = F.priceEUR, eurInfo = $('#eurinfo'), eurAuto = $('#eurauto');
  let rateT, rateSeq = 0;
  const showEur = () => {
    const cur = F.currency.value, p = num(F.price.value);
    eurBox.hidden = cur === 'EUR';
    if (cur === 'EUR') return;
    eurAuto.hidden = !b.eurManual;
    if (b.eurManual) eurInfo.textContent = 'Zelf ingevuld.';
    else if (p == null) { eurIn.value = ''; eurInfo.textContent = 'Wordt automatisch omgerekend met de ECB-koers van de aankoopdatum.'; }
    else if (F.bought.value && F.bought.value < ECB_START) { eurIn.value = ''; eurInfo.textContent = 'Voor 1999 is er geen ECB-koers: vul het bedrag in euro zelf in.'; }
    else if (b.priceEUR != null && b.rate) eurInfo.textContent = `Koers ${String(b.rate).replace('.', ',')} van ${fmtD(b.rateDate)} (ECB).`;
    else if (b.ratePending) eurInfo.textContent = 'Wordt omgerekend zodra je online bent.';
  };
  const recalc = () => {
    if (b.eurManual || F.currency.value === 'EUR') { showEur(); return; }
    clearTimeout(rateT); const seq = ++rateSeq;
    rateT = setTimeout(async () => {
      collect(); eurInfo.textContent = 'Koers opvragen…';
      await Rates.apply(b); if (seq !== rateSeq) return;
      eurIn.value = b.priceEUR != null ? String(b.priceEUR).replace('.', ',') : ''; showEur();
    }, 500);
  };
  ['price', 'currency', 'bought'].forEach(k => F[k].addEventListener('input', recalc));
  F.currency.addEventListener('change', recalc);
  eurIn.oninput = () => { b.eurManual = eurIn.value.trim() !== ''; b.priceEUR = num(eurIn.value); b.rate = null; b.ratePending = false; showEur(); if (!b.eurManual) recalc(); };
  eurAuto.onclick = () => { b.eurManual = false; recalc(); };
  showEur();

  /* ---- categorie toevoegen ---- */
  F.cat.onchange = async () => {
    if (F.cat.value !== '__new') return;
    const name = await promptSheet('Nieuwe categorie', 'Naam van de categorie', '', 'Toevoegen');
    if (!name) { F.cat.value = b.cat || ''; return; }
    let c = cats().find(x => norm(x.name) === norm(name));
    if (!c) c = await DB.saveItem({ id: catId(name) + '_' + uid().slice(-4), kind: 'cat', name, order: cats().length });
    const o = document.createElement('option'); o.value = c.id; o.textContent = c.name;
    if (![...F.cat.options].some(x => x.value === c.id)) F.cat.insertBefore(o, F.cat.querySelector('[value="__new"]'));
    F.cat.value = c.id;
  };

  /* ---- ISBN opzoeken / scannen ---- */
  const fillFrom = async raw => {
    const code = ISBN.clean(raw);
    if (!ISBN.ok(code)) { toast('Dit is geen geldig ISBN'); return; }
    F.isbn.value = code;
    const dups = duplicatesOf({ ...collect(), isbn: code });
    if (dups.length) {
      const r = await dupSheet(dups, `Dit ISBN staat al in je bibliotheek. Heb je een tweede exemplaar of een andere druk? Dan kun je toch verdergaan.`);
      if (r.startsWith('see:')) { state.guard = null; return go('#/boek/' + r.slice(4)); }
      if (r === 'cancel') return;
    }
    if (!navigator.onLine) { toast('Offline: vul de gegevens zelf in'); return; }
    const btn = $('#lookup'); btn.disabled = true; btn.classList.add('busy');
    try {
      const d = await ISBN.lookup(code);
      let n = 0;
      for (const k of ['title', 'author', 'publisher', 'year', 'pages', 'lang']) if (d[k] && !F[k].value.trim()) { F[k].value = d[k]; n++; }
      $$('textarea.grow', F).forEach(t => t.dispatchEvent(new Event('input')));
      if (d.title) toast(n ? `Gevonden: ${d.title}` : 'Gevonden – je velden waren al ingevuld');
      else notFoundSheet(code);
    } catch (e) { toast('Opzoeken mislukt'); }
    btn.disabled = false; btn.classList.remove('busy');
  };
  $('#lookup').onclick = () => F.isbn.value.trim() ? fillFrom(F.isbn.value) : toast('Typ eerst een ISBN of scan de streepjescode');
  $('#scan').onclick = () => scanSheet(fillFrom);

  /* ---- bewaren / verwijderen ---- */
  const save = async e => {
    e && e.preventDefault();
    collect();
    if (!b.title) { toast('Vul minstens de titel in'); F.title.focus(); return; }
    if (b.isbn && !ISBN.ok(b.isbn)) { if (!await confirmSheet('ISBN klopt niet', `“${b.isbn}” is geen geldig ISBN (controlecijfer). Toch zo bewaren?`, 'Toch bewaren', false, 'Verbeteren')) return; }
    b.isbn = b.isbn ? ISBN.clean(b.isbn) : '';
    const dups = (isNew || norm(orig.title) !== norm(b.title) || norm(orig.author) !== norm(b.author) || ISBN.clean(orig.isbn) !== b.isbn) ? duplicatesOf(b) : [];
    if (dups.length) {
      const r = await dupSheet(dups, 'Er staat al een boek met dezelfde titel en auteur (of hetzelfde ISBN) in je bibliotheek. Toch bewaren?');
      if (r.startsWith('see:')) { state.guard = null; return go('#/boek/' + r.slice(4)); }
      if (r === 'cancel') return;
    }
    if (b.currency === 'EUR') b.eurManual = false;
    if (!b.eurManual) await Rates.apply(b); else b.priceEUR = num(eurIn.value);
    if (orig) for (const f of ['cover', 'back']) if (orig[f] && (!b[f] || b[f].local !== orig[f].local || b[f].path !== orig[f].path)) await Files.remove(orig[f]);
    await DB.saveBook(b);
    state.guard = null; toast('Bewaard'); go('#/boek/' + b.id, true);
  };
  F.onsubmit = save; $('[data-save]').onclick = save;
  const del = $('#del'); if (del) del.onclick = async () => {
    if (!await confirmSheet(`${TT(orig).One} verwijderen?`, `“${orig.title}” en de foto's worden uit je bibliotheek gewist.`, 'Verwijderen')) return;
    await DB.deleteBook(orig.id); state.guard = null; toast('Verwijderd'); go('#/', true);
  };
}

/* niets gevonden: op het internet laten zoeken (opent in een apart venster) */
function notFoundSheet(code) {
  const q = encodeURIComponent(code);
  const links = [
    ['Google', `https://www.google.com/search?q=ISBN+${q}`],
    ['bol.com', `https://www.bol.com/be/nl/s/?searchtext=${q}`],
    ['AbeBooks (ook oude en tweedehandse boeken)', `https://www.abebooks.com/servlet/SearchResults?isbn=${q}`],
    ['Bookfinder', `https://www.bookfinder.com/search/?isbn=${q}&mode=isbn&st=sr&ac=qr`],
  ];
  openSheet(`<div class="sh"><h2>Niet gevonden</h2><button data-x>Sluit</button></div>
    <p class="sheet-text">ISBN ${esc(code)} staat niet in de gratis boekendatabanken (Google Books en Open Library). Dat gebeurt vaak bij oudere of gespecialiseerde boeken. Zoek het boek op het internet en vul de gegevens zelf in; het ISBN is al ingevuld.</p>
    <div class="group">${links.map(([n, u]) => `<a class="menu-item" href="${u}" target="_blank" rel="noopener">${I.search} Zoeken op ${esc(n)}</a>`).join('')}</div>`, (sh, close) => {
    $('[data-x]', sh).onclick = close;
  });
}

/* ================= streepjescode scannen =================
   Eigen camerabeeld in hoge resolutie + ZXing (WebAssembly) via BarcodeDetector; werkt ook in Safari op iPhone. */
const SCAN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
let detectorP = null;
function getDetector() {
  return detectorP = detectorP || (async () => {
    if ('BarcodeDetector' in window) {
      try { const f = await window.BarcodeDetector.getSupportedFormats(); if (f.includes('ean_13')) return new window.BarcodeDetector({ formats: SCAN_FORMATS }); } catch (e) { }
    }
    await loadScript('vendor/barcode-detector.js');
    const API = window.BarcodeDetectionAPI;
    API.setZXingModuleOverrides({ locateFile: (path, prefix) => path.endsWith('.wasm') ? new URL('vendor/' + path, location.href).href : prefix + path });
    const d = new API.BarcodeDetector({ formats: SCAN_FORMATS });
    await API.prepareZXingModule({ fireImmediately: true });
    return d;
  })().catch(e => { detectorP = null; throw e; });
}
function isbnFromCode(text) {
  const c = ISBN.clean(text);
  return ISBN.valid13(c) && /^97[89]/.test(c) ? c : null;
}
async function decodeImageFile(file, det) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    // grote foto's verkleinen; een paar uitsneden en draaiingen proberen
    for (const max of [1600, 1000, 2400]) {
      for (const rot of [0, 90]) {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
        const c = document.createElement('canvas'); const x = c.getContext('2d');
        if (rot) { c.width = h; c.height = w; x.translate(h, 0); x.rotate(Math.PI / 2); } else { c.width = w; c.height = h; }
        x.drawImage(img, 0, 0, w, h);
        const r = await det.detect(x.getImageData(0, 0, c.width, c.height));
        for (const b of r) { const i = isbnFromCode(b.rawValue); if (i) return i; }
      }
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}
async function scanSheet(onCode) {
  let stream = null, timer = null, done = false, lastWarn = 0, torch = false;
  const stop = () => { clearTimeout(timer); timer = null; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>Scan ISBN</h2><button data-torch hidden>Lamp</button><span class="sh-sp" data-sp></span></div>
    <div class="reader"><video playsinline muted autoplay></video><div class="aim"><i></i></div><p class="reader-msg">Camera starten…</p></div>
    <p class="hint center">Houd de streepjescode <b>horizontaal</b> in het kader, op zo'n 15 à 20 cm afstand, met genoeg licht. Hou even stil tot het beeld scherp is.</p>
    <label class="btn secondary">${I.camera} Foto van de streepjescode<input type="file" accept="image/*" hidden data-file></label>`, (sh, close) => {
    const video = $('video', sh), msg = $('.reader-msg', sh), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    const finish = code => { if (done) return; done = true; if (navigator.vibrate) navigator.vibrate(60); stop(); close(); onCode(code); };
    const quit = () => { done = true; stop(); };
    $('[data-x]', sh).onclick = () => { quit(); close(); };
    sh.addEventListener('dismiss', quit);
    let det = null;
    $('[data-file]', sh).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      msg.hidden = false; msg.textContent = 'Foto lezen…';
      try {
        det = det || await getDetector();
        const code = await decodeImageFile(file, det);
        if (code) finish(code);
        else { msg.textContent = stream ? '' : 'Geen ISBN-streepjescode gevonden op die foto.'; msg.hidden = !!stream; toast('Geen ISBN-streepjescode gevonden op die foto'); }
      } catch (err) { console.warn(err); toast('De foto kon niet gelezen worden'); }
    };
    const loop = async () => {
      if (done || !stream) return;
      const vw = video.videoWidth, vh = video.videoHeight;
      if (vw && vh) {
        try {
          // middenstrook van het beeld (waar het kader staat), op volle resolutie
          const sw = Math.round(vw * 0.9), shh = Math.round(vh * 0.5);
          const k = Math.min(1, 1920 / sw);
          canvas.width = Math.round(sw * k); canvas.height = Math.round(shh * k);
          ctx.drawImage(video, (vw - sw) / 2, (vh - shh) / 2, sw, shh, 0, 0, canvas.width, canvas.height);
          const r = await det.detect(ctx.getImageData(0, 0, canvas.width, canvas.height));
          for (const b of r) {
            const code = isbnFromCode(b.rawValue);
            if (code) return finish(code);
            if (Date.now() - lastWarn > 3000) { lastWarn = Date.now(); toast('Dit is geen ISBN-streepjescode (prijs- of winkelcode?)'); }
          }
        } catch (e) { console.warn(e); }
      }
      if (!done) timer = setTimeout(loop, 90);
    };
    (async () => {
      try {
        det = await getDetector();
      } catch (e) { console.warn(e); msg.textContent = 'De scanner kon niet geladen worden. Open de app één keer met internet en probeer opnieuw.'; return; }
      if (done) return;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      } catch (e) {
        console.warn(e);
        msg.textContent = 'De camera kon niet gestart worden. Geef de app toestemming voor de camera (iPhone: Instellingen › Safari › Camera › Sta toe), of neem hieronder een foto van de streepjescode.';
        return;
      }
      if (done) { stop(); return; }
      const track = stream.getVideoTracks()[0];
      try { await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { }
      try {
        const caps = track.getCapabilities ? track.getCapabilities() : {};
        if (caps.torch) {
          const tb = $('[data-torch]', sh); tb.hidden = false; $('[data-sp]', sh).hidden = true;
          tb.onclick = async () => { torch = !torch; try { await track.applyConstraints({ advanced: [{ torch }] }); tb.classList.toggle('on', torch); } catch (e) { } };
        }
      } catch (e) { }
      video.srcObject = stream;
      try { await video.play(); } catch (e) { }
      msg.hidden = true;
      loop();
    })();
  });
}

/* ================= categorieën ================= */
function viewCats() {
  const list = cats();
  const count = id => DB.books.filter(b => b.cat === id).length;
  const catCount = id => { const nb = DB.books.filter(b => b.cat === id && typeOf(b) === 'book').length, nm = DB.books.filter(b => b.cat === id && typeOf(b) === 'mag').length;
    return [plural(nb, 'boek', 'boeken'), nm ? plural(nm, 'tijdschrift', 'tijdschriften') : ''].filter(Boolean).join(' · '); };
  app.innerHTML = topbar('Categorieën', { back: '#/' }) + `<main>
    <p class="hint">Elk boek hoort bij één categorie. Tik op een naam om die te wijzigen; met de pijltjes bepaal je de volgorde in de keuzelijsten.</p>
    <div class="group">${list.map((c, i) => `<div class="cat-row">
      <button class="cat-name" data-ren="${c.id}"><b>${esc(c.name)}</b><span>${catCount(c.id)}</span></button>
      <button class="tbtn" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Omhoog">${I.up}</button>
      <button class="tbtn" data-down="${i}" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Omlaag">${I.down}</button>
      <button class="tbtn danger" data-del="${c.id}" aria-label="Verwijderen">${I.trash}</button></div>`).join('') || '<p class="hint" style="padding:14px 16px">Nog geen categorieën.</p>'}</div>
  </main><button class="fab" id="add">${I.plus} Categorie</button>`;
  const reorder = async (i, j) => { const l = cats(); [l[i], l[j]] = [l[j], l[i]]; for (let k = 0; k < l.length; k++) if (l[k].order !== k) { l[k].order = k; await DB.saveItem(l[k], true); } Sync.soon(); viewCats(); };
  $$('[data-up]').forEach(x => x.onclick = () => reorder(+x.dataset.up, +x.dataset.up - 1));
  $$('[data-down]').forEach(x => x.onclick = () => reorder(+x.dataset.down, +x.dataset.down + 1));
  $$('[data-ren]').forEach(x => x.onclick = async () => {
    const c = DB.item(x.dataset.ren); const name = await promptSheet('Categorie wijzigen', 'Naam', c.name);
    if (name && name !== c.name) { c.name = name; await DB.saveItem(c); viewCats(); }
  });
  $$('[data-del]').forEach(x => x.onclick = async () => {
    const c = DB.item(x.dataset.del), n = count(c.id);
    if (n) { toast(`Nog ${plural(n, 'boek', 'boeken')} in “${c.name}”: geef die eerst een andere categorie`); return; }
    if (await confirmSheet('Categorie verwijderen?', `“${c.name}” wordt uit de lijst gewist.`, 'Verwijderen')) { await DB.deleteItem(c.id); viewCats(); }
  });
  $('#add').onclick = async () => {
    const name = await promptSheet('Nieuwe categorie', 'Naam van de categorie', '', 'Toevoegen');
    if (!name) return;
    if (cats().some(x => norm(x.name) === norm(name))) { toast('Die categorie bestaat al'); return; }
    await DB.saveItem({ id: catId(name) + '_' + uid().slice(-4), kind: 'cat', name, order: cats().length }); viewCats();
  };
}
