/* Bibliotheca Halcón – foto bijsnijden: vier hoeken verslepen; schuin gefotografeerde kaften worden rechtgetrokken */
'use strict';

/** Toont het bijsnijscherm. Geeft een Blob (JPEG) terug, of null bij Annuleer. */
async function cropPhoto(source, title = 'Bijsnijden') {
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.crossOrigin = 'anonymous';
    const url = source instanceof Blob ? URL.createObjectURL(source) : source;
    i.onload = () => { if (source instanceof Blob) URL.revokeObjectURL(url); res(i); };
    i.onerror = () => rej(new Error('De foto kon niet geopend worden'));
    i.src = url;
  });
  // werkkopie (max 2200 px), draaien gebeurt op deze kopie
  let src = document.createElement('canvas');
  { const k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight)); src.width = Math.round(img.naturalWidth * k); src.height = Math.round(img.naturalHeight * k); src.getContext('2d').drawImage(img, 0, 0, src.width, src.height); }

  return new Promise(resolve => {
    const box = document.createElement('div'); box.className = 'cropper';
    box.innerHTML = `<div class="cr-top"><button data-no>Annuleer</button><b>${esc(title)}</b><button data-ok class="b">Gebruik</button></div>
      <div class="cr-stage"><canvas></canvas><svg><path class="shade" fill-rule="evenodd"/><polygon/>${[0, 1, 2, 3].map(i => `<circle data-h="${i}" r="13"/>`).join('')}</svg></div>
      <div class="cr-bar"><button data-rot>${svgI('<path d="M20 12a8 8 0 1 1-2.3-5.6L20 9"/><path d="M20 4v5h-5"/>')} Draai</button><button data-full>${svgI('<rect x="4" y="4" width="16" height="16" rx="1.5"/>')} Volledig</button><button data-auto>${svgI('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>')} Opnieuw</button></div>
      <p class="cr-hint">Sleep de vier gouden bolletjes naar de hoeken van het boek. Een schuin gefotografeerd boek wordt vanzelf rechtgetrokken.</p>`;
    document.body.appendChild(box);
    const stage = $('.cr-stage', box), cv = $('canvas', box), svg = $('svg', box), poly = $('polygon', box), shade = $('.shade', box), hs = $$('circle', box);
    let q, scale = 1, ox = 0, oy = 0;
    const inset = () => { const mx = src.width * 0.08, my = src.height * 0.08; q = [[mx, my], [src.width - mx, my], [src.width - mx, src.height - my], [mx, src.height - my]]; };
    const layout = () => {
      const W = stage.clientWidth, H = stage.clientHeight;
      scale = Math.min(W / src.width, H / src.height);
      const w = src.width * scale, h = src.height * scale; ox = (W - w) / 2; oy = (H - h) / 2;
      cv.width = Math.round(w * devicePixelRatio); cv.height = Math.round(h * devicePixelRatio);
      cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.style.left = ox + 'px'; cv.style.top = oy + 'px';
      cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
      svg.setAttribute('width', W); svg.setAttribute('height', H); draw();
    };
    const P = p => [ox + p[0] * scale, oy + p[1] * scale];
    const draw = () => {
      const pts = q.map(P);
      poly.setAttribute('points', pts.map(p => p.join(',')).join(' '));
      const W = stage.clientWidth, H = stage.clientHeight;
      shade.setAttribute('d', `M0 0H${W}V${H}H0Z M${pts.map(p => p.join(' ')).join(' L')}Z`);
      hs.forEach((c, i) => { c.setAttribute('cx', pts[i][0]); c.setAttribute('cy', pts[i][1]); });
    };
    let drag = -1, grab = [0, 0];
    hs.forEach((c, i) => {
      c.addEventListener('pointerdown', e => { e.preventDefault(); drag = i; c.setPointerCapture(e.pointerId); const p = P(q[i]); const r = stage.getBoundingClientRect(); grab = [e.clientX - r.left - p[0], e.clientY - r.top - p[1]]; c.classList.add('on'); });
      c.addEventListener('pointermove', e => {
        if (drag !== i) return;
        const r = stage.getBoundingClientRect();
        const x = (e.clientX - r.left - grab[0] - ox) / scale, y = (e.clientY - r.top - grab[1] - oy) / scale;
        q[i] = [Math.max(0, Math.min(src.width, x)), Math.max(0, Math.min(src.height, y))]; draw();
      });
      const up = () => { drag = -1; c.classList.remove('on'); };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    });
    const close = v => { removeEventListener('resize', layout); box.remove(); resolve(v); };
    $('[data-no]', box).onclick = () => close(null);
    $('[data-full]', box).onclick = () => { q = [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]]; draw(); };
    $('[data-auto]', box).onclick = () => { inset(); draw(); };
    $('[data-rot]', box).onclick = () => {
      const r = document.createElement('canvas'); r.width = src.height; r.height = src.width;
      const x = r.getContext('2d'); x.translate(r.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0);
      q = q.map(([px, py]) => [src.height - py, px]); q = [q[3], q[0], q[1], q[2]];
      src = r; layout();
    };
    $('[data-ok]', box).onclick = async () => {
      const btn = $('[data-ok]', box); btn.disabled = true; btn.textContent = '…';
      await new Promise(r => setTimeout(r, 30));
      const out = warpQuad(src, orderQuad(q));
      out.toBlob(bl => close(bl), 'image/jpeg', 0.92);
    };
    addEventListener('resize', layout);
    inset(); requestAnimationFrame(layout);
  });
}

/** hoeken in volgorde linksboven, rechtsboven, rechtsonder, linksonder (ook als ze gekruist versleept zijn) */
function orderQuad(q) {
  const s = q.map(p => p[0] + p[1]), d = q.map(p => p[0] - p[1]);
  const tl = q[s.indexOf(Math.min(...s))], br = q[s.indexOf(Math.max(...s))];
  const tr = q[d.indexOf(Math.max(...d))], bl = q[d.indexOf(Math.min(...d))];
  return new Set([tl, tr, br, bl].map(String)).size === 4 ? [tl, tr, br, bl] : q;
}

/** perspectief rechttrekken: vierhoek uit src → rechthoek */
function warpQuad(src, q) {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let W = Math.max(dist(q[0], q[1]), dist(q[3], q[2])), H = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
  const k = Math.min(1, 1800 / Math.max(W, H)); W = Math.max(1, Math.round(W * k)); H = Math.max(1, Math.round(H * k));
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  // bijna rechthoekig en recht? dan gewoon uitsnijden (scherper en sneller)
  const axis = Math.abs(q[0][1] - q[1][1]) < 2 && Math.abs(q[3][1] - q[2][1]) < 2 && Math.abs(q[0][0] - q[3][0]) < 2 && Math.abs(q[1][0] - q[2][0]) < 2;
  if (axis) { out.getContext('2d').drawImage(src, q[0][0], q[0][1], q[1][0] - q[0][0], q[3][1] - q[0][1], 0, 0, W, H); return out; }
  const h = homography([[0, 0], [W, 0], [W, H], [0, H]], q);
  const sw = src.width, sh = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, sw, sh).data;
  const od = out.getContext('2d').createImageData(W, H), o = od.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x + 0.5, v = y + 0.5;
      const z = h[6] * u + h[7] * v + 1;
      let fx = (h[0] * u + h[1] * v + h[2]) / z - 0.5, fy = (h[3] * u + h[4] * v + h[5]) / z - 0.5;
      fx = Math.max(0, Math.min(sw - 1.001, fx)); fy = Math.max(0, Math.min(sh - 1.001, fy));
      const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
      const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4, j = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) {
        o[j + c] = (sd[i00 + c] * (1 - ax) + sd[i10 + c] * ax) * (1 - ay) + (sd[i01 + c] * (1 - ax) + sd[i11 + c] * ax) * ay;
      }
      o[j + 3] = 255;
    }
  }
  out.getContext('2d').putImageData(od, 0, 0);
  return out;
}
/** 3x3-matrix (8 getallen) die punten 'from' afbeeldt op 'to' */
function homography(from, to) {
  const A = [], B = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i], [u, v] = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
  }
  return B.map((b, i) => b / A[i][i]);
}
