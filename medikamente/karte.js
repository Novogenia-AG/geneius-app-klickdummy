/* Medikamenten-Landkarte für „Deine Medikamente“ (NovoGenius, Daniel 02.12.2026, 3. Fassung, nur Computer).
   Karten = deine Medikamente (Farbe = Status laut Genetik), frei verschiebbar. Ersatz: altes Medikament ausgegraut dahinter,
   neues versetzt darüber. Pfeile Medikament → Medikament: bremst den Abbau (−), beschleunigt den Abbau (+, blau),
   nicht zusammen nehmen (!, rot); dünne Linie = nur gleicher Abbauweg. Daten: interaktionen.json (Auswahl FDA-Tabellen).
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

  /* ---------- Knoten und Kanten (Daniel 02.12.2026, 3. Fassung) ----------
     Knoten = deine Medikamente, Farbe = Status laut deiner Genetik. Ersatz: das alte Medikament liegt ausgegraut
     dahinter, das neue versetzt darüber (für Wechselwirkungen zählt das neue).
     Kanten Medikament → Medikament (Auswahl aus den FDA-Tabellen, interaktionen.json, fachlich noch zu prüfen):
       hemmt   = A bremst den Abbau von B (dicker Pfeil, „−“; B-Spiegel steigt)
       beschl  = A beschleunigt den Abbau von B (dicker blauer Pfeil, „+“; B-Spiegel sinkt)
       warn    = nicht zusammen nehmen (dicker roter Doppelpfeil, „!“)
       ix      = nur gleicher Abbauweg (dünne Linie, Gen aus geneFuer der App) */
  const IA = {"hemmer":{"CYP2C19":{"stark":["fluconazole","fluoxetine","fluvoxamine","ticlopidine"],"mittel":["esomeprazole","omeprazole","voriconazole","moclobemide","felbamate"]},"CYP2D6":{"stark":["bupropion","fluoxetine","paroxetine","quinidine","terbinafine"],"mittel":["duloxetine","mirabegron","cinacalcet","sertraline","abiraterone"]},"CYP2C9":{"stark":[],"mittel":["amiodarone","fluconazole","miconazole","fluvoxamine"]},"CYP3A4":{"stark":["clarithromycin","itraconazole","ketoconazole","posaconazole","voriconazole","ritonavir","cobicistat","nefazodone"],"mittel":["diltiazem","verapamil","erythromycin","fluconazole","ciprofloxacin","crizotinib","aprepitant"]},"CYP3A5":{"stark":["clarithromycin","itraconazole","ketoconazole","ritonavir"],"mittel":["diltiazem","verapamil"]},"CYP1A2":{"stark":["fluvoxamine","ciprofloxacin","enoxacin"],"mittel":["mexiletine","zileuton"]},"CYP2C8":{"stark":["gemfibrozil"],"mittel":["clopidogrel","teriflunomide","deferasirox"]},"CYP2B6":{"stark":[],"mittel":["clopidogrel","ticlopidine"]}},"induktoren":{"CYP3A4":{"stark":["rifampin","carbamazepine","phenytoin","apalutamide","enzalutamide","mitotane"],"mittel":["efavirenz","bosentan","phenobarbital","primidone","modafinil"]},"CYP3A5":{"stark":["rifampin","carbamazepine","phenytoin"],"mittel":["efavirenz"]},"CYP2C19":{"stark":["rifampin"],"mittel":["efavirenz","apalutamide","carbamazepine"]},"CYP2C9":{"stark":[],"mittel":["rifampin","carbamazepine","enzalutamide","apalutamide"]},"CYP1A2":{"stark":[],"mittel":["phenytoin","rifampin","ritonavir","teriflunomide"]},"CYP2B6":{"stark":["rifampin","carbamazepine"],"mittel":["efavirenz"]}},"substrate":{"CYP3A4":["simvastatin","atorvastatin","lovastatin","midazolam","triazolam","tacrolimus","cyclosporine","sildenafil","quetiapine","amlodipine","nifedipine","felodipine","fentanyl","oxycodone","apixaban","rivaroxaban","ticagrelor","colchicine","budesonide","fluticasone","pimozide","domperidone","ivabradine","dronedarone","tamoxifen","ethinylestradiol","prednisolone","dexamethasone","methylprednisolone","alprazolam","zolpidem","buspirone","trazodone","carbamazepine","clopidogrel"],"CYP2D6":["metoprolol","carvedilol","propafenone","flecainide","codeine","tramadol","oxycodone","tamoxifen","amitriptyline","nortriptyline","imipramine","clomipramine","desipramine","venlafaxine","aripiprazole","risperidone","haloperidol","thioridazine","atomoxetine","dextromethorphan","ondansetron","vortioxetine","eliglustat","tolterodine"],"CYP2C19":["clopidogrel","citalopram","escitalopram","sertraline","amitriptyline","clomipramine","omeprazole","esomeprazole","lansoprazole","pantoprazole","voriconazole","diazepam","clobazam","brivaracetam","proguanil"],"CYP2C9":["warfarin","phenprocoumon","acenocoumarol","phenytoin","celecoxib","ibuprofen","diclofenac","meloxicam","piroxicam","glipizide","glimepiride","tolbutamide","losartan","irbesartan","siponimod","fluvastatin"],"CYP1A2":["clozapine","olanzapine","theophylline","tizanidine","caffeine","duloxetine","melatonin","ramelteon","agomelatine","ropinirole","pirfenidone"],"CYP2C8":["repaglinide","pioglitazone","rosiglitazone","montelukast","paclitaxel","enzalutamide"],"CYP2B6":["bupropion","efavirenz","methadone","cyclophosphamide","ketamine"],"CYP3A5":["tacrolimus","cyclosporine"]},"nicht_zusammen":[[["clopidogrel"],["omeprazole","esomeprazole"],"Diese Magensäureblocker hemmen CYP2C19 und schwächen die Wirkung von Clopidogrel. Die Kombination soll vermieden werden."],[["simvastatin","lovastatin"],["clarithromycin","itraconazole","ketoconazole","posaconazole","erythromycin","ritonavir","cobicistat","nefazodone"],"Starke CYP3A4-Hemmer erhöhen den Statinspiegel stark (Muskelschäden). Die Kombination ist nicht erlaubt."],[["tizanidine"],["ciprofloxacin","fluvoxamine"],"Der Tizanidin-Spiegel steigt stark an (starker Blutdruckabfall, Müdigkeit). Die Kombination ist nicht erlaubt."],[["thioridazine","pimozide"],["fluoxetine","paroxetine","fluvoxamine","bupropion","quinidine"],"Der Spiegel steigt stark an und kann Herzrhythmusstörungen auslösen. Die Kombination ist nicht erlaubt."],[["pimozide","domperidone","dronedarone","ivabradine","colchicine"],["clarithromycin","itraconazole","ketoconazole","posaconazole","voriconazole","ritonavir","cobicistat"],"Starke CYP3A4-Hemmer erhöhen den Spiegel stark. Die Kombination ist nicht erlaubt."],[["tamoxifen"],["paroxetine","fluoxetine","bupropion","quinidine"],"Starke CYP2D6-Hemmer verhindern, dass Tamoxifen aktiviert wird. Die Kombination soll vermieden werden."],[["warfarin","phenprocoumon","acenocoumarol"],["fluconazole","miconazole","amiodarone"],"Die Gerinnungshemmung wird deutlich stärker (Blutungsgefahr). Nur unter engmaschiger ärztlicher Kontrolle."]]};
  const nm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const HEM = {}, IND = {}, SUB = {};
  Object.entries(IA.hemmer).forEach(([e, o]) => { HEM[e] = {}; o.stark.forEach(x => HEM[e][nm(x)] = 'stark'); o.mittel.forEach(x => HEM[e][nm(x)] = HEM[e][nm(x)] || 'mittel'); });
  Object.entries(IA.induktoren).forEach(([e, o]) => { IND[e] = {}; o.stark.forEach(x => IND[e][nm(x)] = 'stark'); o.mittel.forEach(x => IND[e][nm(x)] = IND[e][nm(x)] || 'mittel'); });
  Object.entries(IA.substrate).forEach(([e, a]) => { SUB[e] = new Set(a.map(nm)); });
  const auff = g => { try { return !!(K.gene && K.gene[g] && genBucket(g) === 'auffaellig'); } catch (e) { return false; } };
  const gene = w => { try { return (geneFuer(w) || []).filter(g => K.gene && K.gene[g]); } catch (e) { return []; } };
  const istSub = (w, e) => SUB[e] && (SUB[e].has(nm(name(w))) || gene(w).includes(e));
  const verbot = (a, b) => { const x = nm(name(a)), y = nm(name(b)); for (const [l, r, t] of IA.nicht_zusammen) { const L1 = l.map(nm), R1 = r.map(nm); if ((L1.includes(x) && R1.includes(y)) || (L1.includes(y) && R1.includes(x))) return t; } return ''; };
  const karte = w => { const i = stInfo(st(w)); return { w, t: name(w), sev: i.sev, kurz: i.kurz, ic: i.ic }; };
  function daten() {
    const N = [], L = [];
    liste.forEach(w => { const er = EBN.vor && ersatz[w];
      N.push(er ? Object.assign({ id: 'm:' + w, typ: 'paar', alt: karte(w) }, karte(er)) : Object.assign({ id: 'm:' + w, typ: 'med' }, karte(w))); });
    N.forEach(n => n.g = gene(n.w));
    for (let i = 0; i < N.length; i++) for (let k = i + 1; k < N.length; k++) {
      const a = N[i], b = N[k], t = verbot(a.w, b.w);
      if (t) { L.push({ a: a.id, b: b.id, typ: 'warn', text: t }); continue; }
      let gerichtet = false;
      [[a, b], [b, a]].forEach(([x, y]) => {
        const hm = [], bs = []; let stark = false;
        Object.keys(HEM).forEach(e => { const s = HEM[e][nm(x.t)]; if (s && istSub(y.w, e)) { hm.push(e); stark = stark || s === 'stark'; } });
        Object.keys(IND).forEach(e => { const s = IND[e][nm(x.t)]; if (s && istSub(y.w, e)) { bs.push(e); stark = stark || s === 'stark'; } });
        if (hm.length) { L.push({ a: x.id, b: y.id, typ: 'hemmt', enz: hm, stark, auff: hm.some(auff) }); gerichtet = true; }
        if (bs.length) { L.push({ a: x.id, b: y.id, typ: 'beschl', enz: bs, stark, auff: bs.some(auff) }); gerichtet = true; }
      });
      if (!gerichtet && EBN.ix) { const gs = a.g.filter(g => b.g.includes(g)); if (gs.length) L.push({ a: a.id, b: b.id, typ: 'ix', enz: gs, auff: gs.some(auff) }); }
    }
    /* zwei Pfeile zwischen demselben Paar: gegenläufig biegen */
    L.forEach(l => { const n = L.filter(m => (m.a === l.a && m.b === l.b) || (m.a === l.b && m.b === l.a)); if (n.length > 1) l.bieg = n.indexOf(l) % 2 ? -1 : 1; });
    N.forEach(n => { n.ix = L.filter(l => l.typ !== 'ix' && (l.a === n.id || l.b === n.id)).length; });
    return { N, L };
  }

  /* ---------- Anordnung (Computer): Kreis, dann Feder-Modell – verbundene Medikamente rücken zusammen ---------- */
  function anordnen(N, L, W, H) {
    const P = new Map(), cx = W / 2, cy = H / 2, meds = N.slice().sort((a, b) => b.ix - a.ix);
    meds.forEach((n, k) => { const a = k / Math.max(1, meds.length) * Math.PI * 2 - Math.PI / 2, r = n.ix ? .27 : .4;
      P.set(n.id, POS[n.id] ? { x: POS[n.id][0] * W, y: POS[n.id][1] * H, fix: true } : { x: cx + Math.cos(a) * W * r, y: cy + Math.sin(a) * H * (r + .04), fix: false }); });
    const len = { hemmt: 290, beschl: 290, warn: 290, ix: 260 };
    for (let it = 0; it < 420; it++) {
      const f = new Map(N.map(n => [n.id, { x: 0, y: 0 }]));
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const a = P.get(N[i].id), b = P.get(N[j].id); const dx = a.x - b.x, dy = (a.y - b.y) * 1.6, d2 = dx * dx + dy * dy + .01, d = Math.sqrt(d2), r = 100000 / d2;
        f.get(N[i].id).x += dx / d * r; f.get(N[i].id).y += dy / d * r; f.get(N[j].id).x -= dx / d * r; f.get(N[j].id).y -= dy / d * r; }
      L.forEach(l => { const a = P.get(l.a), b = P.get(l.b); if (!a || !b) return; const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + .01, k = (d - len[l.typ]) * (l.typ === 'ix' ? .02 : .035);
        f.get(l.a).x += dx / d * k; f.get(l.a).y += dy / d * k; f.get(l.b).x -= dx / d * k; f.get(l.b).y -= dy / d * k; });
      N.forEach(n => { const p = P.get(n.id); if (p.fix) return; const q = f.get(n.id); q.x += (cx - p.x) * .006; q.y += (cy - p.y) * .012;
        const t = 1 - it / 420; p.x += Math.max(-20, Math.min(20, q.x)) * t; p.y += Math.max(-20, Math.min(20, q.y)) * t;
        p.x = Math.max(120, Math.min(W - 120, p.x)); p.y = Math.max(60, Math.min(H - 60, p.y)); });
    }
    return P;
  }

  /* ---------- Zeichnen ---------- */
  let drag = null;
  /* Mittelpunkt merken, Ecke setzen (kein translate(-50%): die App überschreibt transform an manchen Karten) */
  const place = (el, x, y) => { el.dataset.x = x; el.dataset.y = y; el.style.left = (x - el.offsetWidth / 2) + 'px'; el.style.top = (y - el.offsetHeight / 2) + 'px'; };
  const KT = { hemmt: ['−', 'bremst den Abbau von', 'Spiegel steigt'], beschl: ['+', 'beschleunigt den Abbau von', 'Spiegel sinkt'], warn: ['!', 'nicht zusammen nehmen', ''], ix: ['', 'gleicher Abbauweg', ''] };
  function zeichne(box) {
    ladePos();
    const { N, L } = daten();
    const W = Math.max(760, box.clientWidth || box.parentElement.clientWidth || 900);
    const H = Math.max(520, 140 + 52 * N.length);
    const P = anordnen(N, L, W, H);
    const nT = t => L.filter(l => l.typ === t).length, nm2 = k => { const n = N.find(x => x.id === k); return n ? n.t : k; };
    const teile = [nT('warn') ? `<b class="mk-c-warn">${nT('warn')}× nicht zusammen nehmen</b>` : '', nT('hemmt') ? `<b class="mk-c-hemmt">${nT('hemmt')}× bremst den Abbau</b>` : '', nT('beschl') ? `<b class="mk-c-beschl">${nT('beschl')}× beschleunigt den Abbau</b>` : '', nT('ix') ? `${nT('ix')}× gleicher Abbauweg` : ''].filter(Boolean);
    const pill = s => { const i = stInfo(s); return `<span class="mr-s s-${i.sev}">${ico(i.ic, '', 11)}<span>${i.kurz}</span></span>`; };
    const leg = `<div class="mk-sum">${teile.length ? 'Zwischen deinen Medikamenten: ' + teile.join(' · ') : 'Zwischen deinen Medikamenten ist keine Wechselwirkung bekannt.'}</div>
      <div class="mk-leg"><span class="mk-st">Status laut deiner Genetik: ${[0, 1, 3, 2].map(pill).join('')}</span></div>
      <div class="mk-leg">
       <span class="mk-lt"><svg width="58" height="22"><line x1="4" y1="11" x2="44" y2="11" class="mk-ls warn"/><circle cx="29" cy="11" r="9" class="mk-lb warn"/><text x="29" y="15" class="mk-lbt">!</text></svg>nicht zusammen nehmen</span>
       <span class="mk-lt"><svg width="58" height="22"><line x1="4" y1="11" x2="44" y2="11" class="mk-ls hemmt"/><path d="M42,4 L56,11 L42,18z" class="mk-la hemmt"/><circle cx="24" cy="11" r="9" class="mk-lb hemmt"/><text x="24" y="15" class="mk-lbt">−</text></svg>bremst den Abbau (Spiegel steigt)</span>
       <span class="mk-lt"><svg width="58" height="22"><line x1="4" y1="11" x2="44" y2="11" class="mk-ls beschl"/><path d="M42,4 L56,11 L42,18z" class="mk-la beschl"/><circle cx="24" cy="11" r="9" class="mk-lb beschl"/><text x="24" y="15" class="mk-lbt">+</text></svg>beschleunigt den Abbau (Spiegel sinkt)</span>
       <label><input type="checkbox" data-ebn="ix" ${EBN.ix ? 'checked' : ''}> <i class="mk-l ix"></i>gleicher Abbauweg</label>
       <label><input type="checkbox" data-ebn="vor" ${EBN.vor ? 'checked' : ''}> <i class="mk-l stapel"></i>Ersatz (alt ausgegraut dahinter)</label>
       <button type="button" class="mk-reset">Neu anordnen</button></div>`;
    const kartenHtml = (n, extra) => `<span class="mk-t">${ico('pillimg', '', 18)}<b>${E(n.t)}</b></span><span class="mr-s s-${n.sev}">${ico(n.ic, '', 12)}<span>${n.kurz}</span></span>${extra || ''}`;
    const knoten = N.map(n => { const p = P.get(n.id), anz = n.ix ? `<span class="mk-anz" title="${n.ix} Wechselwirkung${n.ix > 1 ? 'en' : ''}">${n.ix}</span>` : '';
      if (n.typ === 'paar') return `<div class="mk-n mk-paar" data-k="${E(n.id)}" data-x="${p.x}" data-y="${p.y}" style="left:${p.x}px;top:${p.y}px">
          <div class="mk-med mk-alt c-${n.alt.sev}" title="Bisher: ${E(n.alt.t)}">${kartenHtml(n.alt)}</div>
          <div class="mk-med mk-neu c-${n.sev}"><span class="mk-tag">ersetzt ${E(n.alt.t)}</span>${kartenHtml(n)}${anz}
            ${ARZT ? '' : `<button type="button" class="mk-x" data-weg="${E(n.alt.w)}" title="Ersatzvorschlag verwerfen">${ico('x', '', 13)}</button>`}</div></div>`;
      return `<div class="mk-n mk-med c-${n.sev}" data-k="${E(n.id)}" data-x="${p.x}" data-y="${p.y}" style="left:${p.x}px;top:${p.y}px">${kartenHtml(n)}${anz}
        ${ARZT ? '' : `<button type="button" class="mk-x" data-ersatz="${E(n.w)}" title="Ersatzvorschlag notieren">${ico('swap', '', 14)}</button>`}</div>`; }).join('');
    const marker = (id, c) => `<marker id="${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="18" markerHeight="18" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${c}"/></marker>`;
    box.innerHTML = `${leg}
      <div class="mk-board" style="height:${H}px;width:${W}px"><svg class="mk-svg" width="100%" height="${H}"><defs>${marker('mk-a-hemmt', '#E5533D')}${marker('mk-a-beschl', '#3B82F6')}${marker('mk-a-warn', '#FF4D4D')}</defs>
        ${L.map((l, i) => { const k = KT[l.typ], wer = nm2(l.a), wen = nm2(l.b);
          const tip = l.typ === 'warn' ? `${wer} und ${wen}: ${l.text}` : l.typ === 'ix' ? `${wer} und ${wen} werden beide über ${l.enz.join(', ')} abgebaut.` : `${wer} ${k[1]} ${wen} (über ${l.enz.join(', ')}${l.stark ? ', stark' : ''}) – ${wen}: ${k[2]}.${l.auff ? ' Dieses Enzym arbeitet bei dir zusätzlich anders.' : ''}`;
          return `<g class="mk-e mk-e-${l.typ} ${l.stark ? 'stark' : ''} ${l.auff ? 'auff' : ''}" data-e="${i}"><title>${E(tip)}</title><path/>${k[0] ? '' : `<text class="mk-et">${E(l.enz.join(', '))}</text>`}</g>`; }).join('')}
        <g class="mk-badges">${L.map((l, i) => KT[l.typ][0] ? `<g class="mk-b mk-b-${l.typ}" data-b="${i}"><circle r="13"/><text dy="5">${KT[l.typ][0]}</text></g>` : '').join('')}</g></svg>${knoten}</div>
      <p class="mk-note">Zieh die Karten, wohin du willst; antippen öffnet die Details. Pfeile zeigen, welches Medikament den Abbau eines anderen bremst (−) oder beschleunigt (+); rot mit Rufzeichen heißt: nicht zusammen nehmen. Sprich Kombinationen mit deiner Ärztin oder deinem Arzt ab – die App ändert nichts an deiner Medikation. Wechselwirkungen: Auswahl aus den FDA-Tabellen zu Abbau-Enzymen.</p>`;
    const board = box.querySelector('.mk-board');
    const kanten = () => L.forEach((l, i) => {
      const g = board.querySelector(`[data-e="${i}"]`), a = board.querySelector(`[data-k="${CSS.escape(l.a)}"]`), b = board.querySelector(`[data-k="${CSS.escape(l.b)}"]`); if (!g || !a || !b) return;
      const A = { x: +a.dataset.x, y: +a.dataset.y, w: a.offsetWidth / 2 + 4, h: a.offsetHeight / 2 + 4 }, B = { x: +b.dataset.x, y: +b.dataset.y, w: b.offsetWidth / 2 + 4, h: b.offsetHeight / 2 + 4 };
      const cut = (p, q, s) => { const dx = q.x - p.x, dy = q.y - p.y; const t = Math.min(dx ? s.w / Math.abs(dx) : 1e9, dy ? s.h / Math.abs(dy) : 1e9); return { x: p.x + dx * Math.min(t, .5), y: p.y + dy * Math.min(t, .5) }; };
      const p1 = cut(A, B, A), p2 = cut(B, A, B), mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2, bend = l.bieg ? 34 * l.bieg : l.typ === 'ix' ? 16 : 0;
      const nx = -(p2.y - p1.y), ny = p2.x - p1.x, nl = Math.sqrt(nx * nx + ny * ny) || 1, qx = mx + nx / nl * bend, qy = my + ny / nl * bend;
      const path = g.querySelector('path'); path.setAttribute('d', `M${p1.x},${p1.y} Q${qx},${qy} ${p2.x},${p2.y}`);
      if (l.typ === 'hemmt' || l.typ === 'beschl') path.setAttribute('marker-end', `url(#mk-a-${l.typ})`);
      if (l.typ === 'warn') { path.setAttribute('marker-end', 'url(#mk-a-warn)'); path.setAttribute('marker-start', 'url(#mk-a-warn)'); }
      const bx = .25 * p1.x + .5 * qx + .25 * p2.x, by = .25 * p1.y + .5 * qy + .25 * p2.y;
      const bd = board.querySelector(`[data-b="${i}"]`); if (bd) bd.setAttribute('transform', `translate(${bx},${by})`); /* Plaketten liegen in einer eigenen obersten Ebene */
      const t = g.querySelector('.mk-et'); if (t) { t.setAttribute('x', bx); t.setAttribute('y', by - 6); }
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
      board.querySelectorAll('.mk-b').forEach(g => { const l = L[+g.dataset.b]; g.classList.toggle('on', !!k && (l.a === k || l.b === k)); });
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
        else { const n = N.find(x => x.id === d.k); if (n) openDetail(n.w); } };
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
.mk-sum b{font-size:15px}.mk-c-warn{color:#FF6B6B}.mk-c-hemmt{color:#FF8A70}.mk-c-beschl{color:#7FB0FF}
.mk-ls{stroke-width:6}.mk-ls.warn{stroke:#FF4D4D}.mk-ls.hemmt{stroke:#E5533D}.mk-ls.beschl{stroke:#3B82F6}
.mk-la.hemmt{fill:#E5533D}.mk-la.beschl{fill:#3B82F6}
.mk-lb{stroke:#fff;stroke-width:2}.mk-lb.warn{fill:#D32F2F}.mk-lb.hemmt{fill:#E5533D}.mk-lb.beschl{fill:#3B82F6}
.mk-lbt{fill:#fff;font-size:14px;font-weight:900;text-anchor:middle}
.mk-l.stapel{width:18px;height:12px;border:2px solid rgba(255,255,255,.5);border-radius:3px;box-shadow:-5px -4px 0 -1px rgba(255,255,255,.25)}
.mk-e-hemmt path,.mk-e-beschl path,.mk-e-warn path{fill:none;stroke-linecap:round}
.mk-e-hemmt path{stroke:#E5533D;stroke-width:5}.mk-e-hemmt.stark path{stroke-width:8}
.mk-e-beschl path{stroke:#3B82F6;stroke-width:5}.mk-e-beschl.stark path{stroke-width:8}
.mk-e-warn path{stroke:#FF4D4D;stroke-width:8;stroke-dasharray:14 7}
.mk-b circle{stroke:#fff;stroke-width:2.5}.mk-b text{fill:#fff;font-size:18px;font-weight:900;text-anchor:middle;pointer-events:none}
.mk-b-hemmt circle{fill:#E5533D}.mk-b-beschl circle{fill:#3B82F6}.mk-b-warn circle{fill:#D32F2F;r:15}
.mk-hl .mk-b{opacity:.15}.mk-hl .mk-b.on{opacity:1}
.mk-e title{pointer-events:auto}.mk-e path{pointer-events:stroke}.mk-svg .mk-e{pointer-events:auto}
.mk-paar{padding:0;background:none;border:0;box-shadow:none}
.mk-paar .mk-med{position:relative;min-width:170px}
.mk-alt{position:absolute!important;left:-22px;top:-20px;right:22px;bottom:20px;z-index:-1;opacity:.5;filter:grayscale(.85);box-shadow:none;pointer-events:none}
.mk-alt .mr-s{visibility:hidden}
.mk-neu{box-shadow:0 12px 28px rgba(0,0,0,.45)}
.mk-neu .mk-tag{display:block;margin:-2px 0 2px}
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
