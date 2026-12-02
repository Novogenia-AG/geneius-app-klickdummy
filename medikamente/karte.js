/* Medikamenten-Landkarte für „Deine Medikamente“ (NovoGenius, Daniel 02.12.2026, 2. Fassung, nur Computer).
   Zweite Ansicht neben der Liste: deine Medikamente als Karten (Farbe = Status laut Genetik), frei verschiebbar.
   Linie Medikament <-> Medikament = mögliche Wechselwirkung über einen gemeinsamen Abbauweg (Gen/Enzym aus geneFuer).
   Ersatzvorschlag: ausgegraute Karte mit Pfeil. Nur Darstellung, bewertet nichts neu.
   Erzeugt von GENE NUGGETS/medikarte/karte_build.py – nicht von Hand ändern. */
(function () {
  'use strict';
  if (typeof vMeine !== 'function' || typeof render !== 'function') return;
  const KEY_ANS = 'ndr-meine-ansicht', KEY_POS = 'ndr-karte-pos:', KEY_EBN = 'ndr-karte-ebenen';
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ansicht = () => { try { return localStorage.getItem(KEY_ANS) || 'liste'; } catch (e) { return 'liste'; } };
  const setAnsicht = a => { try { localStorage.setItem(KEY_ANS, a); } catch (e) { } render(); };
  let EBN = { ix: true, vor: true };
  try { const x = JSON.parse(localStorage.getItem(KEY_EBN) || '{}'); ['ix', 'vor'].forEach(k => { if (typeof x[k] === 'boolean') EBN[k] = x[k]; }); } catch (e) { }
  const posKey = () => { try { return KEY_POS + kundeSchluessel(); } catch (e) { return KEY_POS + 'x'; } };
  let POS = {}; const ladePos = () => { try { POS = JSON.parse(localStorage.getItem(posKey()) || '{}'); } catch (e) { POS = {}; } };
  const speicherPos = () => { try { localStorage.setItem(posKey(), JSON.stringify(POS)); } catch (e) { } };
  window.ndrKarte = { setAnsicht };

  /* ---------- Umschalter Liste | Landkarte in „Deine Medikamente“ ---------- */
  const vMeine0 = vMeine;
  vMeine = function () {
    const h = vMeine0.apply(this, arguments);
    if (!K || !liste.length) return h;
    const a = ansicht();
    const sw = `<div class="mk-sw" role="tablist" aria-label="Ansicht"><button type="button" role="tab" aria-selected="${a !== 'karte'}" onclick="ndrKarte.setAnsicht('liste')">${ico('n-list', '', 15)} Liste</button><button type="button" role="tab" aria-selected="${a === 'karte'}" onclick="ndrKarte.setAnsicht('karte')"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="7" r="2.5"/><circle cx="11" cy="18" r="2.5"/><path d="M7.3 6.5 16.6 7M6.4 8.2l3.4 7.7M17.4 9.1l-4.6 7"/></svg> Landkarte</button></div>`;
    if (a !== 'karte') return h.replace(/(<div id="wsrows">|<div class="sp-liste">)/, sw + '$1');
    /* Karte statt der Zeilen; Kopf, Bilanz und Hinweise bleiben */
    return h.replace(/<div id="wsrows">[\s\S]*?<\/div>\s*<button class="fab"/, sw + '<div id="mkarte"></div><button class="fab"')
      .replace(/<div class="sp-liste">[\s\S]*?<\/div>\s*(?=<div class="gx-ohnebox">|<button class="fab")/, sw + '<div id="mkarte"></div>');
  };
  const render0 = render;
  render = function () { render0.apply(this, arguments); const m = document.getElementById('mkarte'); if (m) zeichne(m); };

  /* ---------- Knoten und Kanten (Daniel 02.12.2026, 2. Fassung: nur Medikamente) ----------
     Knoten = deine Medikamente, Farbe = Status laut deiner Genetik. Kante Medikament ↔ Medikament = mögliche
     Wechselwirkung: beide werden über dasselbe Gen/Enzym abgebaut (geneFuer der App). Arbeitet dieses Gen bei dir
     anders (Einteilung „auffällig“), ist die Linie gelb. Ersatzvorschlag = ausgegraute Karte mit Pfeil. */
  const auff = g => { try { return !!(K.gene && K.gene[g] && genBucket(g) === 'auffaellig'); } catch (e) { return false; } };
  const gene = w => { try { return (geneFuer(w) || []).filter(g => K.gene && K.gene[g]); } catch (e) { return []; } };
  function daten() {
    const N = new Map(), L = [];
    const add = (id, o) => { if (!N.has(id)) N.set(id, Object.assign({ id }, o)); return N.get(id); };
    liste.forEach(w => { const i = stInfo(st(w)); add('m:' + w, { typ: 'med', w, t: name(w), sev: i.sev, kurz: i.kurz, ic: i.ic, g: gene(w) }); });
    if (EBN.vor) liste.forEach(w => { const er = ersatz[w]; if (!er) return; const j = stInfo(st(er));
      add('v:' + er, { typ: 'vor', w: er, von: w, t: name(er), sev: j.sev, kurz: j.kurz, ic: j.ic, g: gene(er) }); L.push({ a: 'm:' + w, b: 'v:' + er, typ: 'vor' }); });
    if (EBN.ix) { const ns = [...N.values()];
      for (let i = 0; i < ns.length; i++) for (let k = i + 1; k < ns.length; k++) { const a = ns[i], b = ns[k];
        if (a.typ === 'vor' && b.typ === 'vor') continue; if ((a.typ === 'vor' && a.von === b.w) || (b.typ === 'vor' && b.von === a.w)) continue;
        const gs = a.g.filter(g => b.g.includes(g)); if (!gs.length) continue;
        L.push({ a: a.id, b: b.id, typ: 'ix', gs, auff: gs.some(auff), grau: a.typ === 'vor' || b.typ === 'vor' }); } }
    N.forEach(n => { n.ix = L.filter(l => l.typ === 'ix' && !l.grau && (l.a === n.id || l.b === n.id)).length; });
    return { N: [...N.values()], L };
  }

  /* ---------- Anordnung (Computer): Kreis, dann Feder-Modell – verbundene Medikamente rücken zusammen ---------- */
  function anordnen(N, L, W, H) {
    const P = new Map(), cx = W / 2, cy = H / 2, meds = N.filter(n => n.typ === 'med').sort((a, b) => b.ix - a.ix);
    meds.forEach((n, k) => { const a = k / Math.max(1, meds.length) * Math.PI * 2 - Math.PI / 2, r = n.ix ? .26 : .4;
      P.set(n.id, POS[n.id] ? { x: POS[n.id][0] * W, y: POS[n.id][1] * H, fix: true } : { x: cx + Math.cos(a) * W * r, y: cy + Math.sin(a) * H * (r + .04), fix: false }); });
    N.filter(n => n.typ === 'vor').forEach(n => { const m = P.get('m:' + n.von) || { x: cx, y: cy };
      P.set(n.id, POS[n.id] ? { x: POS[n.id][0] * W, y: POS[n.id][1] * H, fix: true } : { x: m.x + (m.x < cx ? -200 : 200), y: m.y + 10, fix: false }); });
    const len = { vor: 230, ix: 250 };
    for (let it = 0; it < 420; it++) {
      const f = new Map(N.map(n => [n.id, { x: 0, y: 0 }]));
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const a = P.get(N[i].id), b = P.get(N[j].id); const dx = a.x - b.x, dy = (a.y - b.y) * 1.6, d2 = dx * dx + dy * dy + .01, d = Math.sqrt(d2), r = 90000 / d2;
        f.get(N[i].id).x += dx / d * r; f.get(N[i].id).y += dy / d * r; f.get(N[j].id).x -= dx / d * r; f.get(N[j].id).y -= dy / d * r; }
      L.forEach(l => { const a = P.get(l.a), b = P.get(l.b); if (!a || !b) return; const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + .01, k = (d - len[l.typ]) * .03 * (l.grau ? .5 : 1);
        f.get(l.a).x += dx / d * k; f.get(l.a).y += dy / d * k; f.get(l.b).x -= dx / d * k; f.get(l.b).y -= dy / d * k; });
      N.forEach(n => { const p = P.get(n.id); if (p.fix) return; const q = f.get(n.id); q.x += (cx - p.x) * .006; q.y += (cy - p.y) * .012;
        const t = 1 - it / 420; p.x += Math.max(-20, Math.min(20, q.x)) * t; p.y += Math.max(-20, Math.min(20, q.y)) * t;
        p.x = Math.max(110, Math.min(W - 110, p.x)); p.y = Math.max(50, Math.min(H - 50, p.y)); });
    }
    return P;
  }

  /* ---------- Zeichnen ---------- */
  let drag = null;
  /* Mittelpunkt merken, Ecke setzen (kein translate(-50%): die App überschreibt transform an manchen Karten) */
  const place = (el, x, y) => { el.dataset.x = x; el.dataset.y = y; el.style.left = (x - el.offsetWidth / 2) + 'px'; el.style.top = (y - el.offsetHeight / 2) + 'px'; };
  function zeichne(box) {
    ladePos();
    const { N, L } = daten();
    const W = Math.max(720, box.clientWidth || box.parentElement.clientWidth || 900);
    const H = Math.max(500, 120 + 46 * N.length);
    const P = anordnen(N, L, W, H);
    const nIx = L.filter(l => l.typ === 'ix' && !l.grau).length, nAuff = L.filter(l => l.typ === 'ix' && !l.grau && l.auff).length;
    const pill = s => { const i = stInfo(s); return `<span class="mr-s s-${i.sev}">${ico(i.ic, '', 11)}<span>${i.kurz}</span></span>`; };
    const leg = `<div class="mk-sum">${nIx ? `<b>${nIx}</b> mögliche Wechselwirkung${nIx > 1 ? 'en' : ''} zwischen deinen Medikamenten${nAuff ? `, davon <b class="mk-gelb">${nAuff}</b> über ein Gen, das bei dir anders arbeitet` : ''}.` : 'Zwischen deinen Medikamenten ist keine Wechselwirkung über einen gemeinsamen Abbauweg bekannt.'}</div>
      <div class="mk-leg"><span class="mk-st">Status laut deiner Genetik: ${[0, 1, 3, 2].map(pill).join('')}</span>
      <label><input type="checkbox" data-ebn="ix" ${EBN.ix ? 'checked' : ''}> <i class="mk-l ix"></i>mögliche Wechselwirkung</label>
      <span class="mk-lt"><i class="mk-l ix auff"></i>über ein Gen, das bei dir anders arbeitet</span>
      <label><input type="checkbox" data-ebn="vor" ${EBN.vor ? 'checked' : ''}> <i class="mk-l vor"></i>Ersatzvorschlag</label>
      <button type="button" class="mk-reset">Neu anordnen</button></div>`;
    const knoten = N.map(n => { const p = P.get(n.id);
      return `<div class="mk-n mk-med ${n.typ === 'vor' ? 'mk-vor' : ''} c-${n.sev}" data-k="${E(n.id)}" data-x="${p.x}" data-y="${p.y}" style="left:${p.x}px;top:${p.y}px">
        ${n.typ === 'vor' ? '<span class="mk-tag">Vorschlag</span>' : ''}<span class="mk-t">${ico('pillimg', '', 18)}<b>${E(n.t)}</b></span>
        <span class="mr-s s-${n.sev}">${ico(n.ic, '', 12)}<span>${n.kurz}</span></span>
        ${n.typ === 'med' && n.ix ? `<span class="mk-anz" title="${n.ix} mögliche Wechselwirkung${n.ix > 1 ? 'en' : ''}">${n.ix}</span>` : ''}
        ${n.typ === 'med' && !ARZT ? `<button type="button" class="mk-x" data-ersatz="${E(n.w)}" title="Ersatzvorschlag notieren">${ico('swap', '', 14)}</button>` : ''}
        ${n.typ === 'vor' ? `<button type="button" class="mk-x" data-weg="${E(n.von)}" title="Vorschlag verwerfen">${ico('x', '', 13)}</button>` : ''}</div>`; }).join('');
    const nm = k => { const n = N.find(x => x.id === k); return n ? n.t : k; };
    box.innerHTML = `${leg}
      <div class="mk-board" style="height:${H}px;width:${W}px"><svg class="mk-svg" width="100%" height="${H}"><defs>
        <marker id="mk-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#C6D63F"/></marker></defs>
        ${L.map((l, i) => `<g class="mk-e mk-e-${l.typ} ${l.grau ? 'grau' : ''} ${l.auff ? 'auff' : ''}" data-e="${i}" ${l.gs ? `style="--w:${1.6 + l.gs.length}px"` : ''}><path/>${l.typ === 'vor' ? '<text class="mk-et">Vorschlag</text>' : `<text class="mk-et">⇄ ${E(l.gs.join(', '))}</text><title>${E(nm(l.a))} und ${E(nm(l.b))} werden beide über ${E(l.gs.join(', '))} abgebaut${l.auff ? ' – dieses Gen arbeitet bei dir anders' : ''}.</title>`}</g>`).join('')}</svg>${knoten}</div>
      <p class="mk-note">Zieh die Karten, wohin du willst; antippen öffnet die Details. Eine Linie heißt: Beide Medikamente werden über dasselbe Gen abgebaut (Name auf der Linie) und können sich deshalb in ihrer Wirkung beeinflussen. Sprich Kombinationen mit deiner Ärztin oder deinem Arzt ab – die App ändert nichts an deiner Medikation.</p>`;
    const board = box.querySelector('.mk-board');
    const kanten = () => L.forEach((l, i) => {
      const g = board.querySelector(`[data-e="${i}"]`), a = board.querySelector(`[data-k="${CSS.escape(l.a)}"]`), b = board.querySelector(`[data-k="${CSS.escape(l.b)}"]`); if (!g || !a || !b) return;
      /* Lage aus left/top (= Mittelpunkt) und der Layoutgröße – unabhängig von Scrollen und Schriftladen */
      const A = { x: +a.dataset.x, y: +a.dataset.y, w: a.offsetWidth / 2, h: a.offsetHeight / 2 }, B = { x: +b.dataset.x, y: +b.dataset.y, w: b.offsetWidth / 2, h: b.offsetHeight / 2 };
      const cut = (p, q, s) => { const dx = q.x - p.x, dy = q.y - p.y; const t = Math.min(dx ? s.w / Math.abs(dx) : 1e9, dy ? s.h / Math.abs(dy) : 1e9); return { x: p.x + dx * Math.min(t, .5), y: p.y + dy * Math.min(t, .5) }; };
      const p1 = cut(A, B, A), p2 = cut(B, A, B), mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2, bend = l.typ === 'vor' ? 0 : 18;
      const nx = -(p2.y - p1.y), ny = p2.x - p1.x, nl = Math.sqrt(nx * nx + ny * ny) || 1, qx = mx + nx / nl * bend, qy = my + ny / nl * bend;
      const path = g.querySelector('path'); path.setAttribute('d', `M${p1.x},${p1.y} Q${qx},${qy} ${p2.x},${p2.y}`);
      if (l.typ === 'vor') path.setAttribute('marker-end', 'url(#mk-ar)');
      const t = g.querySelector('text'); if (t) { t.setAttribute('x', qx); t.setAttribute('y', qy - 6); }
    });
    /* Überlappungen mit den echten Kartengrößen auflösen (selbst verschobene Karten bleiben, wo sie sind).
       Erst wenn die Fläche sichtbar ist – beim Zeichnen kann die Ansicht noch verborgen sein (Größe 0). */
    const fit = () => { if (!board.offsetWidth || drag) return;
    const els = [...board.querySelectorAll('.mk-n')], R = els.map(el => ({ el, fix: !!POS[el.dataset.k], x: +el.dataset.x, y: +el.dataset.y, w: el.offsetWidth / 2 + 10, h: el.offsetHeight / 2 + 10 }));
    for (let it = 0; it < 120; it++) { let mv = false;
      for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; const ox = a.w + b.w - Math.abs(a.x - b.x), oy = a.h + b.h - Math.abs(a.y - b.y);
        if (ox > 0 && oy > 0) { mv = true; const sx = a.x < b.x ? -1 : 1, sy = a.y < b.y ? -1 : 1, fa = a.fix ? 0 : b.fix ? 1 : .5, fb = 1 - fa;
          if (ox < oy) { a.x += sx * ox * fa; b.x -= sx * ox * fb; } else { a.y += sy * oy * fa; b.y -= sy * oy * fb; } } }
      R.forEach(r => { r.x = Math.max(r.w, Math.min(W - r.w, r.x)); r.y = Math.max(r.h, Math.min(H - r.h, r.y)); }); if (!mv) break; }
    R.forEach(r => place(r.el, r.x, r.y)); kanten(); };
    requestAnimationFrame(fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    try { new ResizeObserver(() => fit()).observe(board); } catch (e) { }
    /* Hervorheben: Karte anfassen oder darüberfahren → ihre Verbindungen bleiben hell */
    const hl = k => { board.classList.toggle('mk-hl', !!k); board.querySelectorAll('.mk-e').forEach(g => { const l = L[+g.dataset.e]; g.classList.toggle('on', !!k && (l.a === k || l.b === k)); });
      board.querySelectorAll('.mk-n').forEach(n => n.classList.toggle('on', !!k && (n.dataset.k === k || L.some(l => (l.a === k && l.b === n.dataset.k) || (l.b === k && l.a === n.dataset.k))))); };
    board.querySelectorAll('.mk-n').forEach(el => {
      el.addEventListener('pointerenter', () => { if (!drag) hl(el.dataset.k); });
      el.addEventListener('pointerleave', () => { if (!drag) hl(null); });
      el.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        e.preventDefault(); el.setPointerCapture(e.pointerId);
        drag = { el, k: el.dataset.k, x0: e.clientX, y0: e.clientY, l0: +el.dataset.x, t0: +el.dataset.y, moved: false }; el.classList.add('drag'); hl(el.dataset.k);
      });
      el.addEventListener('pointermove', e => { if (!drag || drag.el !== el) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        place(el, Math.max(40, Math.min(W - 40, drag.l0 + dx)), Math.max(24, Math.min(H - 24, drag.t0 + dy))); kanten(); });
      const ende = () => { if (!drag || drag.el !== el) return; el.classList.remove('drag'); const d = drag; drag = null;
        if (d.moved) { POS[d.k] = [+el.dataset.x / W, +el.dataset.y / H]; speicherPos(); }
        else { const n = N.find(x => x.id === d.k); if (n && (n.typ === 'med' || n.typ === 'vor')) openDetail(n.w); } };
      el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
    });
    box.querySelectorAll('[data-ersatz]').forEach(b => b.onclick = e => { e.stopPropagation(); openErsatz(b.dataset.ersatz); });
    box.querySelectorAll('[data-weg]').forEach(b => b.onclick = e => { e.stopPropagation(); aufhebenErsatz(b.dataset.weg); });
    box.querySelectorAll('[data-ebn]').forEach(c => c.onchange = () => { EBN[c.dataset.ebn] = c.checked; try { localStorage.setItem(KEY_EBN, JSON.stringify(EBN)); } catch (e) { } render(); });
    box.querySelector('.mk-reset').onclick = () => { POS = {}; speicherPos(); render(); };
  }
  addEventListener('resize', () => { const m = document.getElementById('mkarte'); if (m && !drag) zeichne(m); });

  /* ---------- Aussehen ---------- */
  const css = document.createElement('style'); css.id = 'mk-css';
  css.textContent = `
.mk-sw{display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);margin:6px 0 14px}
.mk-sw button{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:8px 16px;font:inherit;font-weight:700;font-size:14px;color:inherit;background:none;cursor:pointer;min-height:40px}
.mk-sw button[aria-selected=true]{background:#C6D63F;color:#26001D}
.mk-hint{font-size:13px;opacity:.75;margin:0 0 8px}
.mk-leg{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin:0 0 10px;font-size:13.5px}
.mk-leg label{display:inline-flex;align-items:center;gap:7px;cursor:pointer}
.mk-leg input{accent-color:#C6D63F;width:16px;height:16px}
.mk-l{display:inline-block;width:26px;height:0;border-top:2px solid;vertical-align:middle}
.mk-reset{margin-left:auto;border:1px solid rgba(255,255,255,.3);background:none;color:inherit;border-radius:999px;padding:7px 14px;font:inherit;font-weight:700;font-size:13px;cursor:pointer;min-height:36px}
.mk-board{position:relative;max-width:100%;border-radius:22px;overflow:hidden;touch-action:none;background:radial-gradient(circle at 50% 50%,rgba(140,29,110,.28),rgba(38,0,29,.55) 70%),#2A0724;
  background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1.2px),radial-gradient(circle at 50% 50%,rgba(140,29,110,.28),rgba(38,0,29,.55) 70%);background-size:22px 22px,100% 100%;border:1px solid rgba(255,255,255,.12)}
.mk-svg{position:absolute;inset:0;pointer-events:none}
.mk-e path{fill:none;stroke-width:2;transition:opacity .2s}
.mk-l.vor{border-color:#C6D63F;border-top-style:dashed}
.mk-e-vor path{stroke:#C6D63F;stroke-width:2.6;stroke-dasharray:7 6}
.mk-sum{font-size:15px;margin:0 0 8px}.mk-sum b{font-size:17px}.mk-gelb{color:#F2C14E}
.mk-st{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}.mk-st .mr-s{transform:scale(.92)}
.mk-lt{display:inline-flex;align-items:center;gap:7px}
.mk-l.ix{border-color:#B79BD6;border-top-width:3px}.mk-l.ix.auff{border-color:#F2C14E}
.mk-e-ix path{stroke:#B79BD6;stroke-width:var(--w,2.6px);opacity:.85}
.mk-e-ix.auff path{stroke:#F2C14E;opacity:1}
.mk-e-ix .mk-et{fill:#E7DAF5}.mk-e-ix.auff .mk-et{fill:#FFE3A1}
.mk-med .mk-anz{top:-9px;right:-9px}
.mk-e.grau{opacity:.45}
.mk-et{fill:#fff;font-size:11px;font-weight:700;text-anchor:middle;paint-order:stroke;stroke:#2A0724;stroke-width:4px}
.mk-hl .mk-e{opacity:.12}.mk-hl .mk-e.on{opacity:1}.mk-hl .mk-n{opacity:.35}.mk-hl .mk-n.on,.mk-hl .mk-n.drag{opacity:1}
.mk-n{position:absolute;transform:none!important;cursor:grab;user-select:none;-webkit-user-select:none;transition:opacity .2s,box-shadow .2s;z-index:2}
.mk-n.drag{cursor:grabbing;z-index:5;box-shadow:0 18px 40px rgba(0,0,0,.45)}
.mk-med{display:flex;flex-direction:column;gap:6px;min-width:150px;max-width:210px;padding:10px 34px 10px 12px;border-radius:16px;background:#FBF4F9;color:#26001D;border-left:5px solid #9E9E9E;box-shadow:0 8px 22px rgba(0,0,0,.35)}
.mk-med.c-crit{border-left-color:#D32F2F;background:#FBE3E3}.mk-med.c-warn{border-left-color:#F0A020;background:#FDF0DA}.mk-med.c-ok{border-left-color:#2E9E4F;background:#E6F4E9}.mk-med.c-hin{border-left-color:#3B7BBF;background:#E3EEF9}
.mk-med .mk-t{display:flex;align-items:center;gap:7px;font-size:14px;line-height:1.2}
.mk-med .mk-t svg{flex:none}
.mk-med .mr-s{align-self:flex-start}
.mk-vor{opacity:.62;border-style:dashed;border-width:2px 2px 2px 5px;border-color:rgba(38,0,29,.35);filter:saturate(.45)}
.mk-vor:hover,.mk-vor.on{opacity:.95;filter:none}
.mk-tag{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.7}
.mk-x{position:absolute;top:6px;right:6px;width:26px;height:26px;border-radius:9px;border:0;display:grid;place-items:center;background:rgba(94,0,71,.1);color:#5E0047;cursor:pointer}
.mk-x:hover{background:#5E0047;color:#fff}
.mk-anz{position:absolute;top:-8px;right:-8px;min-width:22px;height:22px;border-radius:11px;background:#F2C14E;color:#26001D;font-size:12px;font-weight:800;display:grid;place-items:center;padding:0 5px}
.mk-note{font-size:12.5px;opacity:.75;margin:10px 2px 0;line-height:1.45}
@media (max-width:600px){.mk-med{min-width:128px;max-width:160px;padding:8px 30px 8px 10px}.mk-med .mk-t{font-size:12.5px}.mk-reset{margin-left:0}}
@media (prefers-reduced-motion:reduce){.mk-n,.mk-e path{transition:none}}
html.gx-hell .mk-board,html.light .mk-board{background-color:#F3E6EF;background-image:radial-gradient(rgba(94,0,71,.09) 1px,transparent 1.2px);border-color:rgba(94,0,71,.15)}
html.gx-hell .mk-et,html.light .mk-et{fill:#26001D;stroke:#F3E6EF}`;
  document.head.appendChild(css);
  try { render(); } catch (e) { }
})();
