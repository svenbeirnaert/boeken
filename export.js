/* Bibliotheca Halcón – lijst maken: PDF en Excel, met zelf gekozen gegevens en sortering */
'use strict';
const COLS = [
  ['photo', 'Foto kaft', 0], ['type', 'Soort', 0.95], ['title', 'Titel', 3], ['author', 'Auteur(s)', 2], ['publisher', 'Uitgeverij', 1.6],
  ['year', 'Jaar', 0.62], ['edition', 'Druk', 0.55], ['lang', 'Taal', 1], ['cat', 'Categorie', 1.15], ['isbn', 'ISBN', 1.5],
  ['pages', "Pagina's", 0.72], ['condition', 'Staat', 0.95], ['bought', 'Aankoopdatum', 1.1], ['shop', 'Waar gekocht', 1.4],
  ['price', 'Prijs', 0.95], ['priceEUR', 'Prijs in euro', 0.95], ['note', 'Opmerking', 2.4],
];
const COL = Object.fromEntries(COLS.map(c => [c[0], c]));
const EXPORT_DEFAULT = { cols: ['photo', 'title', 'author', 'publisher', 'year', 'lang', 'cat'], sort: 'author', dir: 1, which: 'all', kinds: 'book', cats: [], langs: [], orient: 'auto', title: 'Boekenlijst' };
const exportSettings = () => Object.assign({}, EXPORT_DEFAULT, JSON.parse(localStorage.getItem(LS + 'export') || '{}'));

function cellText(b, k) {
  switch (k) {
    case 'type': return TT(b).One;
    case 'lang': return langName(b.lang);
    case 'cat': return catName(b.cat);
    case 'bought': return fmtD(b.bought);
    case 'edition': return b.edition ? b.edition + 'e' : '';
    case 'price': return num(b.price) == null ? '' : fmtMoney(num(b.price), b.currency || 'EUR');
    case 'priceEUR': return b.priceEUR == null ? '' : fmtMoney(b.priceEUR);
    default: return String(b[k] ?? '');
  }
}
const sortLabel = k => (SORTS.find(s => s[0] === k) || [, k])[1].toLowerCase();

function selectBooks(s) {
  const base = DB.books.filter(b => s.kinds === 'both' || typeOf(b) === (s.kinds || 'book'));
  if (s.which !== 'pick') return base;
  return base.filter(b => (!s.cats.length || s.cats.includes(b.cat)) && (!s.langs.length || s.langs.includes(b.lang)));
}
function pickLabel(s) {
  const k = s.kinds === 'both' ? 'boeken en tijdschriften' : '';
  if (s.which !== 'pick') return k;
  return [k, s.cats.map(catName).filter(Boolean).join(', '), s.langs.map(langName).join(', ')].filter(Boolean).join(' · ');
}

function viewExport() {
  const s = exportSettings();
  // keuze vooraf invullen met de filter van de boekenlijst
  if (state.f.cat || state.f.lang) { s.which = 'pick'; s.cats = state.f.cat ? [state.f.cat] : []; s.langs = state.f.lang ? [state.f.lang] : []; }
  s.cats = (s.cats || []).filter(id => DB.item(id)); s.langs = s.langs || [];
  s.kinds = state.f.type === 'mag' ? 'mag' : 'book';
  const nAll = DB.books.length;
  const check = (on, attrs, title, sub = '') => `<button type="button" class="check ${on ? 'on' : ''}" ${attrs}><span class="box">${I.check}</span><span><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span></button>`;
  app.innerHTML = topbar('Lijst maken', { back: '#/' }) + `<main><form class="form" id="xf" autocomplete="off">
    <div class="group"><h3>Uit welk deel</h3>
      <div class="field"><div class="seg" id="kinds"><button type="button" data-k="book" class="${s.kinds === 'book' ? 'on' : ''}">Boeken</button><button type="button" data-k="mag" class="${s.kinds === 'mag' ? 'on' : ''}">Tijdschriften</button><button type="button" data-k="both" class="${s.kinds === 'both' ? 'on' : ''}">Beide</button></div></div>
    </div>
    <div class="group"><h3>Welke</h3>
      ${check(s.which === 'all', 'data-which="all"', 'Alles uit dit deel', `<span id="nall">${plural(selectBooks({ ...s, which: 'all' }).length, 'item', 'items')}</span>`)}
      ${check(s.which === 'pick', 'data-which="pick"', 'Een keuze maken', 'per categorie en/of taal')}
      <div id="pick" ${s.which === 'pick' ? '' : 'hidden'}>
        <div class="pick-h">Categorieën <small>(niets aangeduid = alle)</small></div>
        <div class="colgrid">${cats().map(c => `<button type="button" class="chip ${s.cats.includes(c.id) ? 'on' : ''}" data-pc="${c.id}">${esc(c.name)}</button>`).join('')}</div>
        <div class="pick-h">Talen <small>(niets aangeduid = alle)</small></div>
        <div class="colgrid">${LANGS.map(([c, n]) => `<button type="button" class="chip ${s.langs.includes(c) ? 'on' : ''}" data-pl="${c}">${n}</button>`).join('')}</div>
        <p class="pick-n" id="pickn"></p>
      </div>
    </div>
    <div class="group"><h3>Gegevens in de lijst</h3>
      <div class="colgrid">${COLS.map(([k, label]) => `<button type="button" class="chip ${s.cols.includes(k) ? 'on' : ''}" data-col="${k}">${label}</button>`).join('')}</div>
      <div class="chips-actions"><button type="button" data-all>Alles</button><button type="button" data-std>Standaard</button><button type="button" data-none>Niets</button></div>
    </div>
    <div class="group"><h3>Sorteren</h3>
      <label class="field"><span>Sorteren op</span><select name="sort">${SORTS.filter(x => x[0] !== 'added').concat([['pages', "Aantal pagina's"], ['isbn', 'ISBN'], ['edition', 'Druk']]).map(([k, n]) => `<option value="${k}" ${s.sort === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="field"><div class="seg" id="dir"><button type="button" data-d="1" class="${s.dir > 0 ? 'on' : ''}">Oplopend (A → Z, oud → nieuw)</button><button type="button" data-d="-1" class="${s.dir < 0 ? 'on' : ''}">Aflopend</button></div></div>
      <p class="hint" style="padding-top:6px">Auteurs worden gesorteerd op familienaam; bij titels tellen lidwoorden (De, Het, The, Der…) niet mee.</p>
    </div>
    <div class="group"><h3>PDF</h3>
      <label class="field"><span>Titel bovenaan de lijst</span><input name="title" value="${esc(s.title)}"></label>
      <div class="field"><span>Pagina</span><div class="seg" id="orient"><button type="button" data-o="auto" class="${s.orient === 'auto' ? 'on' : ''}">Automatisch</button><button type="button" data-o="portrait" class="${s.orient === 'portrait' ? 'on' : ''}">Staand</button><button type="button" data-o="landscape" class="${s.orient === 'landscape' ? 'on' : ''}">Liggend</button></div></div>
    </div>
    <div class="btn-row two-btn">
      <button type="button" class="btn primary" id="mkpdf">${I.doc} PDF maken</button>
      <button type="button" class="btn secondary" id="mkxls">${I.table} Excel maken</button>
    </div>
    <p class="hint center">In Excel komen geen foto's; alle andere aangevinkte gegevens wel, met een filter op elke kolom.</p>
  </form></main>`;
  const F = $('#xf');
  const store = () => { s.sort = F.sort.value; s.title = F.title.value.trim() || 'Boekenlijst'; localStorage.setItem(LS + 'export', JSON.stringify(s)); };
  const pickN = () => { const n = selectBooks({ ...s, which: 'pick' }).length; $('#pickn').textContent = `${plural(n, 'item', 'items')} in deze keuze`; };
  $$('[data-which]').forEach(x => x.onclick = () => { s.which = x.dataset.which; $$('[data-which]').forEach(y => y.classList.toggle('on', y === x)); $('#pick').hidden = s.which !== 'pick'; pickN(); store(); });
  $$('[data-pc]').forEach(x => x.onclick = () => { const k = x.dataset.pc; s.cats = s.cats.includes(k) ? s.cats.filter(c => c !== k) : [...s.cats, k]; x.classList.toggle('on'); pickN(); store(); });
  $$('[data-pl]').forEach(x => x.onclick = () => { const k = x.dataset.pl; s.langs = s.langs.includes(k) ? s.langs.filter(c => c !== k) : [...s.langs, k]; x.classList.toggle('on'); pickN(); store(); });
  $$('#kinds [data-k]').forEach(x => x.onclick = () => { s.kinds = x.dataset.k; $$('#kinds [data-k]').forEach(y => y.classList.toggle('on', y === x)); $('#nall').textContent = plural(selectBooks({ ...s, which: 'all' }).length, 'item', 'items'); pickN(); store(); });
  pickN();
  const paintCols = () => $$('[data-col]').forEach(x => x.classList.toggle('on', s.cols.includes(x.dataset.col)));
  $$('[data-col]').forEach(x => x.onclick = () => { const k = x.dataset.col; s.cols = s.cols.includes(k) ? s.cols.filter(c => c !== k) : COLS.map(c => c[0]).filter(c => c === k || s.cols.includes(c)); paintCols(); store(); });
  $('[data-all]').onclick = () => { s.cols = COLS.map(c => c[0]); paintCols(); store(); };
  $('[data-std]').onclick = () => { s.cols = [...EXPORT_DEFAULT.cols]; paintCols(); store(); };
  $('[data-none]').onclick = () => { s.cols = []; paintCols(); store(); };
  $$('#dir button').forEach(x => x.onclick = () => { s.dir = +x.dataset.d; $$('#dir button').forEach(y => y.classList.toggle('on', y === x)); store(); });
  $$('#orient button').forEach(x => x.onclick = () => { s.orient = x.dataset.o; $$('#orient button').forEach(y => y.classList.toggle('on', y === x)); store(); });
  F.sort.onchange = store; F.title.oninput = store;
  const books = () => sortBooks(selectBooks(s), s.sort, s.dir);
  const run = async (fn, btn) => {
    store();
    if (!s.cols.filter(c => c !== 'photo').length) { toast('Vink minstens één gegeven aan'); return; }
    const list = books(); if (!list.length) { toast('Niets in deze lijst'); return; }
    const html = btn.innerHTML; btn.disabled = true; btn.textContent = 'Even geduld…';
    try { await fn(list, s); } catch (e) { console.error(e); toast('Maken mislukt: ' + (e.message || e)); }
    btn.disabled = false; btn.innerHTML = html;
  };
  $('#mkpdf').onclick = e => run(listPDF, e.currentTarget);
  $('#mkxls').onclick = e => run(listXLSX, e.currentTarget);
}

/* ================= PDF ================= */
const PDF_FONTS = [['ebg-400.ttf', 'EBG', 'normal'], ['ebg-400i.ttf', 'EBG', 'italic'], ['ebg-600.ttf', 'EBG', 'bold'], ['cormorant-600.ttf', 'Corm', 'normal']];
const fontCache = {};
async function addPdfFonts(doc) {
  for (const [file, name, style] of PDF_FONTS) {
    if (!fontCache[file]) {
      const buf = new Uint8Array(await (await fetch('fonts/' + file)).arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      fontCache[file] = btoa(s);
    }
    doc.addFileToVFS(file, fontCache[file]); doc.addFont(file, name, style);
  }
}
function loadLogo(src, maxW = 420) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, maxW / img.naturalWidth); const c = document.createElement('canvas'); c.width = img.naturalWidth * k; c.height = img.naturalHeight * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res({ src: c.toDataURL('image/png'), w: c.width, h: c.height }); };
    img.onerror = () => res(null); img.src = src;
  });
}

async function listPDF(list, s) {
  await loadScript('vendor/jspdf.umd.min.js');
  const cols = s.cols.filter(c => COL[c]);
  const photo = cols.includes('photo'), tcols = cols.filter(c => c !== 'photo');
  const orient = s.orient !== 'auto' ? s.orient : (tcols.length + (photo ? 1 : 0) > 6 || (tcols.includes('note') && tcols.length > 4) ? 'landscape' : 'portrait');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: orient });
  await addPdfFonts(doc);
  const PW = orient === 'landscape' ? 297 : 210, PH = orient === 'landscape' ? 210 : 297, M = 12;
  const bord = [92, 22, 34], bordD = [62, 12, 22], gold = [201, 162, 74], goldL = [231, 206, 138], ink = [43, 26, 20], muted = [122, 102, 86], cream = [250, 243, 228];
  const logo = await loadLogo('icons/logo-gold.png');
  const n = tcols.length;
  const fs = n <= 5 ? 9.6 : n <= 8 ? 8.8 : n <= 11 ? 8 : 7.2, lh = fs * 0.43;
  const PHW = photo ? 16 : 0, avail = PW - 2 * M - PHW;
  const wsum = tcols.reduce((a, k) => a + COL[k][2], 0);
  const widths = tcols.map(k => COL[k][2] / wsum * avail);
  // foto's: afmetingen vooraf
  const sizes = {};
  if (photo) await Promise.all(list.map(async b => { if (b.cover && b.cover.thumb) sizes[b.id] = await imgSize(b.cover.thumb); }));
  const sub = [s.kinds === 'mag' ? plural(list.length, 'tijdschrift', 'tijdschriften') : s.kinds === 'both' ? plural(list.length, 'titel', 'titels') : plural(list.length, 'boek', 'boeken'), `gesorteerd op ${sortLabel(s.sort)}${s.dir < 0 ? ' (aflopend)' : ''}`, pickLabel(s)].filter(Boolean).join('  ·  ');

  const header = first => {
    const H = first ? 30 : 20;
    doc.setFillColor(...bord); doc.rect(0, 0, PW, H, 'F');
    doc.setFillColor(...bordD); doc.rect(0, H - 6, PW, 6, 'F');
    doc.setDrawColor(...gold); doc.setLineWidth(0.6); doc.line(0, H - 2.2, PW, H - 2.2); doc.setLineWidth(0.2); doc.line(0, H - 1.1, PW, H - 1.1);
    if (logo) { const h = H - 9, w = h * logo.w / logo.h; doc.addImage(logo.src, 'PNG', M, 1.8, w, h, 'logo'); }
    doc.setTextColor(...goldL); doc.setFont('Corm', 'normal'); doc.setFontSize(first ? 21 : 15);
    doc.text(s.title, PW - M, first ? 13 : 10.5, { align: 'right' });
    if (first) { doc.setFont('EBG', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...cream); doc.text(sub, PW - M, 20.5, { align: 'right' }); }
    return H + 5;
  };
  const tableHead = y => {
    const HH = 7.2;
    doc.setFillColor(...bordD); doc.rect(M, y, PW - 2 * M, HH, 'F');
    doc.setTextColor(...goldL); doc.setFont('EBG', 'bold'); doc.setFontSize(fs - 0.2);
    let x = M + PHW;
    if (photo) doc.text('Kaft', M + 1.6, y + 4.8);
    tcols.forEach((k, i) => { doc.text(doc.splitTextToSize(COL[k][1], widths[i] - 2.4)[0], x + 1.4, y + 4.8); x += widths[i]; });
    doc.setDrawColor(...gold); doc.setLineWidth(0.35); doc.line(M, y + HH, PW - M, y + HH);
    return y + HH;
  };
  let y = tableHead(header(true));
  list.forEach((b, r) => {
    const txt = tcols.map((k, i) => {
      doc.setFont('EBG', k === 'title' ? 'bold' : k === 'author' ? 'italic' : 'normal'); doc.setFontSize(fs);
      return doc.splitTextToSize(cellText(b, k), widths[i] - 2.8);
    });
    const sz = sizes[b.id]; let iw = 0, ih = 0;
    if (photo && sz) { iw = 12; ih = iw * sz.h / sz.w; if (ih > 18) { ih = 18; iw = ih * sz.w / sz.h; } }
    const h = Math.max(Math.max(1, ...txt.map(t => t.length)) * lh + 3.4, photo ? (ih || 8) + 3 : 0);
    if (y + h > PH - 15) { doc.addPage(); y = tableHead(header(false)); }
    if (r % 2) { doc.setFillColor(250, 245, 234); doc.rect(M, y, PW - 2 * M, h, 'F'); }
    doc.setDrawColor(226, 211, 176); doc.setLineWidth(0.2); doc.line(M, y + h, PW - M, y + h);
    if (photo && sz) doc.addImage(b.cover.thumb, 'JPEG', M + 1.5 + (12 - iw) / 2, y + 1.5, iw, ih, 'c_' + b.id, 'FAST');
    let x = M + PHW;
    txt.forEach((t, i) => {
      const k = tcols[i];
      doc.setFont('EBG', k === 'title' ? 'bold' : k === 'author' ? 'italic' : 'normal'); doc.setFontSize(fs);
      doc.setTextColor(...(k === 'title' ? ink : k === 'note' ? muted : ink));
      doc.text(t, x + 1.4, y + 1.7 + lh * 0.92); x += widths[i];
    });
    y += h;
  });
  const pages = doc.getNumberOfPages(), printed = fmtD(todayISO());
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...gold); doc.setLineWidth(0.3); doc.line(M, PH - 10.5, PW - M, PH - 10.5);
    doc.setFont('EBG', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...muted);
    doc.text(`Afgedrukt op ${printed}`, M, PH - 6.3);
    doc.setFont('EBG', 'italic'); doc.text('Bibliotheca Halcón', PW / 2, PH - 6.3, { align: 'center' });
    doc.setFont('EBG', 'normal'); doc.text(`pagina ${i} / ${pages}`, PW - M, PH - 6.3, { align: 'right' });
  }
  await shareOrDownload(doc.output('blob'), safeName(`${s.title} ${todayISO()}.pdf`));
}

/* ================= Excel ================= */
async function listXLSX(list, s) {
  await loadScript('vendor/xlsx.mini.min.js');
  const X = window.XLSX;
  const cols = s.cols.filter(c => c !== 'photo' && COL[c]);
  const head = [];
  cols.forEach(k => { head.push(COL[k][1]); if (k === 'price') head.push('Munt'); });
  const dt = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const rows = list.map(b => {
    const r = [];
    cols.forEach(k => {
      switch (k) {
        case 'year': case 'pages': case 'edition': { const v = num(b[k]); r.push(v == null ? (b[k] || '') : v); break; }
        case 'bought': r.push(dt(b.bought)); break;
        case 'price': r.push(num(b.price) ?? ''); r.push(num(b.price) == null ? '' : (b.currency || 'EUR')); break;
        case 'priceEUR': r.push(b.priceEUR == null ? '' : +b.priceEUR); break;
        case 'lang': case 'cat': case 'type': r.push(cellText(b, k)); break;
        default: r.push(String(b[k] ?? ''));
      }
    });
    return r;
  });
  const ws = X.utils.aoa_to_sheet([head, ...rows], { cellDates: true });
  // opmaak van getallen en datums
  head.forEach((h, c) => {
    const k = h === 'Munt' ? null : COLS.find(x => x[1] === h)[0];
    for (let r = 1; r <= rows.length; r++) {
      const cell = ws[X.utils.encode_cell({ r, c })]; if (!cell || cell.v === '') continue;
      if (k === 'bought') cell.z = 'dd/mm/yyyy';
      if (k === 'price') cell.z = '#,##0.00';
      if (k === 'priceEUR') cell.z = '"€" #,##0.00';
    }
  });
  const wch = { title: 45, author: 28, publisher: 24, note: 50, shop: 22, isbn: 16, cat: 14, lang: 12, bought: 13, condition: 11, priceEUR: 12, price: 10 };
  ws['!cols'] = head.map(h => { const k = h === 'Munt' ? 'munt' : COLS.find(x => x[1] === h)[0]; return { wch: wch[k] || Math.max(8, h.length + 2) }; });
  ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: head.length - 1 } }) };
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Boeken');
  const out = X.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true });
  await shareOrDownload(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), safeName(`${s.title} ${todayISO()}.xlsx`));
}
