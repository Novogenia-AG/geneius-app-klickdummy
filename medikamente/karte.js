/* Medikamenten-Landkarte für „Deine Medikamente“ (NovoGenius, Daniel 02.12.2026, 4. Fassung, nur Computer).
   Karten = deine Medikamente (Farbe = Status laut Genetik), frei verschiebbar. Ersatz: altes Medikament ausgegraut dahinter,
   neues versetzt darüber. Pfeile Medikament → Medikament: bremst den Abbau (−), beschleunigt den Abbau (+, blau),
   nur Paare mit Handlungsbedarf als rote Linie mit „!“ (ohne Richtung, 5. Fassung). Keine Gene in der Karte; Pfeile laufen nie über oder unter eine fremde Karte. Daten: interaktionen.json (Auswahl FDA-Tabellen).
   Erzeugt von GENE NUGGETS/medikarte/karte_build.py – nicht von Hand ändern. */
(function init() {
  'use strict';
  /* Kann vor dem App-Skript laufen (Cache, schnelle Ladung): dann auf das Laden der Seite warten */
  if (window.ndrKarte) return;
  if (typeof vMeine !== 'function' || typeof render !== 'function') { if (document.readyState !== 'complete') addEventListener('load', init, { once: true }); return; }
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

  /* Standardbeispiel (Daniel 02.12.2026): Wer in NovoGenius noch keine Liste gespeichert hat, bekommt ein realistisches Beispiel –
     7 Medikamente, 2 Wechselwirkungen (Omeprazol–Clopidogrel, Omeprazol–Citalopram), 2 Ersatzvorschläge. Eine gespeicherte Liste
     (auch eine leere) bleibt unangetastet. */
  try {
    if (K && typeof listeKey === 'function' && localStorage.getItem(listeKey()) === null && typeof idVonName === 'function') {
      const ids = ['Metformin', 'Amlodipine', 'Clopidogrel', 'Omeprazole', 'Citalopram', 'Simvastatin', 'Hydralazine'].map(idVonName).filter(Boolean).map(String);
      if (ids.length === 7) {
        liste.length = 0; ids.forEach(i => liste.push(i));
        [['Simvastatin', 'Rosuvastatin'], ['Hydralazine', 'Minoxidil']].forEach(([a, b]) => { const x = idVonName(a), y = idVonName(b); if (x && y) ersatz[String(x)] = String(y); });
        speicherListe();
        if (localStorage.getItem(KEY_ANS) === null) localStorage.setItem(KEY_ANS, 'karte');
      }
    }
  } catch (e) { }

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
  const IA = {"hemmer":{"CYP2C19":{"stark":["fluconazole","fluoxetine","fluvoxamine","ticlopidine"],"mittel":["esomeprazole","omeprazole","voriconazole","moclobemide","felbamate"]},"CYP2D6":{"stark":["bupropion","fluoxetine","paroxetine","quinidine","terbinafine"],"mittel":["duloxetine","mirabegron","cinacalcet","sertraline","abiraterone"]},"CYP2C9":{"stark":[],"mittel":["amiodarone","fluconazole","miconazole","fluvoxamine"]},"CYP3A4":{"stark":["clarithromycin","itraconazole","ketoconazole","posaconazole","voriconazole","ritonavir","cobicistat","nefazodone"],"mittel":["diltiazem","verapamil","erythromycin","fluconazole","ciprofloxacin","crizotinib","aprepitant"]},"CYP3A5":{"stark":["clarithromycin","itraconazole","ketoconazole","ritonavir"],"mittel":["diltiazem","verapamil"]},"CYP1A2":{"stark":["fluvoxamine","ciprofloxacin","enoxacin"],"mittel":["mexiletine","zileuton"]},"CYP2C8":{"stark":["gemfibrozil"],"mittel":["clopidogrel","teriflunomide","deferasirox"]},"CYP2B6":{"stark":[],"mittel":["clopidogrel","ticlopidine"]}},"induktoren":{"CYP3A4":{"stark":["rifampin","carbamazepine","phenytoin","apalutamide","enzalutamide","mitotane"],"mittel":["efavirenz","bosentan","phenobarbital","primidone","modafinil"]},"CYP3A5":{"stark":["rifampin","carbamazepine","phenytoin"],"mittel":["efavirenz"]},"CYP2C19":{"stark":["rifampin"],"mittel":["efavirenz","apalutamide","carbamazepine"]},"CYP2C9":{"stark":[],"mittel":["rifampin","carbamazepine","enzalutamide","apalutamide"]},"CYP1A2":{"stark":[],"mittel":["phenytoin","rifampin","ritonavir","teriflunomide"]},"CYP2B6":{"stark":["rifampin","carbamazepine"],"mittel":["efavirenz"]}},"substrate":{"CYP3A4":["simvastatin","atorvastatin","lovastatin","midazolam","triazolam","tacrolimus","cyclosporine","sildenafil","quetiapine","amlodipine","nifedipine","felodipine","fentanyl","oxycodone","apixaban","rivaroxaban","ticagrelor","colchicine","budesonide","fluticasone","pimozide","domperidone","ivabradine","dronedarone","tamoxifen","ethinylestradiol","prednisolone","dexamethasone","methylprednisolone","alprazolam","zolpidem","buspirone","trazodone","carbamazepine","clopidogrel"],"CYP2D6":["metoprolol","carvedilol","propafenone","flecainide","codeine","tramadol","oxycodone","tamoxifen","amitriptyline","nortriptyline","imipramine","clomipramine","desipramine","venlafaxine","aripiprazole","risperidone","haloperidol","thioridazine","atomoxetine","dextromethorphan","ondansetron","vortioxetine","eliglustat","tolterodine"],"CYP2C19":["clopidogrel","citalopram","escitalopram","sertraline","amitriptyline","clomipramine","omeprazole","esomeprazole","lansoprazole","pantoprazole","voriconazole","diazepam","clobazam","brivaracetam","proguanil"],"CYP2C9":["warfarin","phenprocoumon","acenocoumarol","phenytoin","celecoxib","ibuprofen","diclofenac","meloxicam","piroxicam","glipizide","glimepiride","tolbutamide","losartan","irbesartan","siponimod","fluvastatin"],"CYP1A2":["clozapine","olanzapine","theophylline","tizanidine","caffeine","duloxetine","melatonin","ramelteon","agomelatine","ropinirole","pirfenidone"],"CYP2C8":["repaglinide","pioglitazone","rosiglitazone","montelukast","paclitaxel","enzalutamide"],"CYP2B6":["bupropion","efavirenz","methadone","cyclophosphamide","ketamine"],"CYP3A5":["tacrolimus","cyclosporine"]},"nicht_zusammen":[[["clopidogrel"],["omeprazole","esomeprazole"],"Diese Magensäureblocker hemmen CYP2C19 und schwächen die Wirkung von Clopidogrel. Die Kombination soll vermieden werden."],[["simvastatin","lovastatin"],["clarithromycin","itraconazole","ketoconazole","posaconazole","erythromycin","ritonavir","cobicistat","nefazodone"],"Starke CYP3A4-Hemmer erhöhen den Statinspiegel stark (Muskelschäden). Die Kombination ist nicht erlaubt."],[["tizanidine"],["ciprofloxacin","fluvoxamine"],"Der Tizanidin-Spiegel steigt stark an (starker Blutdruckabfall, Müdigkeit). Die Kombination ist nicht erlaubt."],[["thioridazine","pimozide"],["fluoxetine","paroxetine","fluvoxamine","bupropion","quinidine"],"Der Spiegel steigt stark an und kann Herzrhythmusstörungen auslösen. Die Kombination ist nicht erlaubt."],[["pimozide","domperidone","dronedarone","ivabradine","colchicine"],["clarithromycin","itraconazole","ketoconazole","posaconazole","voriconazole","ritonavir","cobicistat"],"Starke CYP3A4-Hemmer erhöhen den Spiegel stark. Die Kombination ist nicht erlaubt."],[["tamoxifen"],["paroxetine","fluoxetine","bupropion","quinidine"],"Starke CYP2D6-Hemmer verhindern, dass Tamoxifen aktiviert wird. Die Kombination soll vermieden werden."],[["warfarin","phenprocoumon","acenocoumarol"],["fluconazole","miconazole","amiodarone"],"Die Gerinnungshemmung wird deutlich stärker (Blutungsgefahr). Nur unter engmaschiger ärztlicher Kontrolle."]],"empfindlich":["midazolam","triazolam","simvastatin","lovastatin","atorvastatin","sildenafil","budesonide","fluticasone","quetiapine","felodipine","nifedipine","ticagrelor","apixaban","rivaroxaban","ivabradine","dronedarone","oxycodone","fentanyl","alprazolam","buspirone","zolpidem","omeprazole","esomeprazole","lansoprazole","pantoprazole","diazepam","clobazam","desipramine","dextromethorphan","eliglustat","atomoxetine","tolterodine","metoprolol","venlafaxine","aripiprazole","celecoxib","glimepiride","tolbutamide","tizanidine","caffeine","ramelteon","melatonin","duloxetine","agomelatine","repaglinide","montelukast","methadone","efavirenz","bupropion"],"enger_spielraum":["warfarin","phenprocoumon","acenocoumarol","phenytoin","carbamazepine","tacrolimus","cyclosporine","theophylline","clozapine","pimozide","thioridazine","flecainide","propafenone","colchicine","siponimod","citalopram","escitalopram","amitriptyline","nortriptyline","imipramine","clomipramine","desipramine","haloperidol","domperidone","quinidine","olanzapine"],"prodrug":["clopidogrel","tamoxifen","codeine","tramadol"]};
  const nm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const HEM = {}, IND = {}, SUB = {};
  Object.entries(IA.hemmer).forEach(([e, o]) => { HEM[e] = {}; o.stark.forEach(x => HEM[e][nm(x)] = 'stark'); o.mittel.forEach(x => HEM[e][nm(x)] = HEM[e][nm(x)] || 'mittel'); });
  Object.entries(IA.induktoren).forEach(([e, o]) => { IND[e] = {}; o.stark.forEach(x => IND[e][nm(x)] = 'stark'); o.mittel.forEach(x => IND[e][nm(x)] = IND[e][nm(x)] || 'mittel'); });
  Object.entries(IA.substrate).forEach(([e, a]) => { SUB[e] = new Set(a.map(nm)); });
  const EMPF = new Set((IA.empfindlich || []).map(nm)), ENG = new Set((IA.enger_spielraum || []).map(nm)), PRO = new Set((IA.prodrug || []).map(nm));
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
      /* Nur Paare, bei denen etwas zu tun ist (Daniel 02.12.2026): eine rote Linie mit „!“, ohne Richtung */
      const a = N[i], b = N[k], t = verbot(a.w, b.w);
      if (t) { L.push({ a: a.id, b: b.id, typ: 'warn', text: t + ' Nicht zusammen nehmen, ohne mit deiner Ärztin oder deinem Arzt zu sprechen.' }); continue; }
      const gr = [];
      [[a, b], [b, a]].forEach(([x, y]) => {
        let hStark = false, hMit = false, bStark = false, bMit = false;
        Object.keys(HEM).forEach(e => { const s = HEM[e][nm(x.t)]; if (s && istSub(y.w, e)) { if (s === 'stark') hStark = true; else hMit = true; } });
        Object.keys(IND).forEach(e => { const s = IND[e][nm(x.t)]; if (s && istSub(y.w, e)) { if (s === 'stark') bStark = true; else bMit = true; } });
        const yn = nm(y.t), eng = ENG.has(yn), empf = EMPF.has(yn), pro = PRO.has(yn);
        if (pro && hStark) gr.push(`${x.t} bremst stark, dass ${y.t} im Körper aktiviert wird – ${y.t} wirkt dann schwächer.`);
        else if ((hStark && (empf || eng)) || (hMit && eng)) gr.push(`${x.t} bremst ${hStark ? 'stark ' : ''}den Abbau von ${y.t} – der Spiegel von ${y.t} steigt${eng ? `, und bei ${y.t} ist der Spielraum zwischen Wirkung und Nebenwirkung klein` : ''}.`);
        if (!pro && ((bStark && (empf || eng)) || (bMit && eng))) gr.push(`${x.t} beschleunigt ${bStark ? 'stark ' : ''}den Abbau von ${y.t} – ${y.t} wirkt dann schwächer.`);
      });
      if (gr.length) L.push({ a: a.id, b: b.id, typ: 'warn', text: gr.join(' ') + ' Mit deiner Ärztin oder deinem Arzt abklären (z. B. Dosis oder Kontrolle).' });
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
    const len = { hemmt: 290, beschl: 290, warn: 380, ix: 260 };
    for (let it = 0; it < 420; it++) {
      const f = new Map(N.map(n => [n.id, { x: 0, y: 0 }]));
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const a = P.get(N[i].id), b = P.get(N[j].id); const dx = a.x - b.x, dy = (a.y - b.y) * 1.6, d2 = dx * dx + dy * dy + .01, d = Math.sqrt(d2), r = 160000 / d2;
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
    const teile = [nT('warn') ? `<b class="mk-c-warn">${nT('warn')}× mit deiner Ärztin oder deinem Arzt abklären</b>` : ''].filter(Boolean);
    const pill = s => { const i = stInfo(s); return `<span class="mr-s s-${i.sev}">${ico(i.ic, '', 11)}<span>${i.kurz}</span></span>`; };
    const leg = `<div class="mk-sum">${teile.length ? 'Zwischen deinen Medikamenten: ' + teile.join(' · ') : 'Zwischen deinen Medikamenten ist keine Wechselwirkung bekannt, bei der du etwas tun musst.'}</div>
      <div class="mk-leg"><span class="mk-st">Status laut deiner Genetik: ${[0, 1, 3, 2].map(pill).join('')}</span></div>
      <div class="mk-leg">
       <span class="mk-lt"><svg width="58" height="22"><line x1="4" y1="11" x2="54" y2="11" class="mk-ls warn"/><circle cx="29" cy="11" r="9" class="mk-lb warn"/><text x="29" y="15" class="mk-lbt">!</text></svg>Wechselwirkung – mit Ärztin oder Arzt abklären (Linie antippen oder darüberfahren für den Grund)</span>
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
      <div class="mk-board" style="height:${H}px;width:${W}px"><svg class="mk-svg" width="100%" height="${H}"><defs></defs>
        ${L.map((l, i) => { const k = KT[l.typ], wer = nm2(l.a), wen = nm2(l.b);
          const tip = l.typ === 'warn' ? `${wer} und ${wen}: ${l.text}` : `${wer} ${k[1]} ${wen}${l.stark ? ' (stark)' : ''} – ${wen}: ${k[2]}.`;
          return `<g class="mk-e mk-e-${l.typ} ${l.stark ? 'stark' : ''}" data-e="${i}"><title>${E(tip)}</title><path/></g>`; }).join('')}
        <g class="mk-badges">${L.map((l, i) => KT[l.typ][0] ? `<g class="mk-b mk-b-${l.typ}" data-b="${i}"><circle r="13"/><text dy="5">${KT[l.typ][0]}</text></g>` : '').join('')}</g></svg>${knoten}</div>
      <p class="mk-note">Zieh die Karten, wohin du willst; antippen öffnet die Details. Eine rote Linie mit Rufzeichen verbindet Medikamente, bei denen du etwas tun solltest: Sprich die Kombination mit deiner Ärztin oder deinem Arzt ab. Wechselwirkungen ohne Handlungsbedarf zeigt die Karte nicht. Die App ändert nichts an deiner Medikation. Grundlage: Auswahl aus den FDA-Tabellen zu Abbau-Enzymen.</p>`;
    const board = box.querySelector('.mk-board');
    /* Pfeile führen nie über oder unter eine andere Karte (Daniel 02.12.2026):
       1. Bogen (quadratische Kurve) mit immer stärkerer Biegung nach beiden Seiten, bis keine fremde Karte berührt wird;
       2. sonst Wegsuche im Raster (A*) um die Karten herum, Weg gestrafft, Ecken gerundet. */
    const PAD = 14, kRect = el => { const x = +el.dataset.x, y = +el.dataset.y, w = el.offsetWidth / 2, h = el.offsetHeight / 2, p = el.classList.contains('mk-paar');
      return { k: el.dataset.k, cx: x, cy: y, x0: x - w - (p ? 22 : 0), y0: y - h - (p ? 20 : 0), x1: x + w, y1: y + h }; };
    const segHit = (a, b, r, pad) => { let t0 = 0, t1 = 1; const dx = b.x - a.x, dy = b.y - a.y, p = [-dx, dx, -dy, dy], q = [a.x - (r.x0 - pad), (r.x1 + pad) - a.x, a.y - (r.y0 - pad), (r.y1 + pad) - a.y];
      for (let i = 0; i < 4; i++) { if (p[i] === 0) { if (q[i] < 0) return false; } else { const t = q[i] / p[i]; if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } } return true; };
    const treffer = (pts, obs, pad) => { let n = 0; for (const r of obs) for (let i = 1; i < pts.length; i++) if (segHit(pts[i - 1], pts[i], r, pad)) { n++; break; } return n; };
    const drin = (p, r, pad) => p.x > r.x0 - pad && p.x < r.x1 + pad && p.y > r.y0 - pad && p.y < r.y1 + pad;
    const raus = (r, p, q) => { const dx = q.x - p.x, dy = q.y - p.y; let t = 1; /* p liegt in r: Austrittspunkt Richtung q (4 px Luft) */
      if (dx > 0) t = Math.min(t, (r.x1 + 4 - p.x) / dx); if (dx < 0) t = Math.min(t, (r.x0 - 4 - p.x) / dx); if (dy > 0) t = Math.min(t, (r.y1 + 4 - p.y) / dy); if (dy < 0) t = Math.min(t, (r.y0 - 4 - p.y) / dy);
      t = Math.max(0, t); return { x: p.x + dx * t, y: p.y + dy * t }; };
    const quad = (p1, q, p2) => Array.from({ length: 33 }, (_, i) => { const t = i / 32, u = 1 - t; return { x: u * u * p1.x + 2 * u * t * q.x + t * t * p2.x, y: u * u * p1.y + 2 * u * t * q.y + t * t * p2.y }; });
    const imFeld = pts => pts.every(p => p.x > 6 && p.x < W - 6 && p.y > 6 && p.y < H - 6);
    function bogen(RA, RB, obs, bieg) {
      const ca = { x: RA.cx, y: RA.cy }, cb = { x: RB.cx, y: RB.cy }, mx = (ca.x + cb.x) / 2, my = (ca.y + cb.y) / 2;
      let nx = -(cb.y - ca.y), ny = cb.x - ca.x; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      let best = null;
      for (const s of [0, 30, 60, 95, 135, 180, 230, 290, 360]) for (const sg of s ? [1, -1] : [1]) {
        const b = s * sg; if (bieg && (b * bieg < 0 || s < 30)) continue;
        const q = { x: mx + nx * b * 2, y: my + ny * b * 2 }; if (drin(q, RA, 6) || drin(q, RB, 6)) continue;
        const p1 = raus(RA, ca, q), p2 = raus(RB, cb, q), pts = quad(p1, q, p2);
        const hit = treffer(pts, obs, PAD) + (imFeld(pts) ? 0 : 1) + treffer(pts.slice(3, -3), [RA, RB], 0), kosten = hit * 1e6 + s;
        if (!best || kosten < best.kosten) best = { kosten, hit, d: `M${p1.x},${p1.y} Q${q.x},${q.y} ${p2.x},${p2.y}` };
        if (!hit) return best;
      }
      return best;
    }
    function raster(RA, RB, obs) {
      const C = 10, gw = Math.ceil(W / C), gh = Math.ceil(H / C), blk = new Uint8Array(gw * gh), id = (x, y) => y * gw + x;
      obs.forEach(r => { for (let x = Math.max(0, Math.floor((r.x0 - 24) / C)); x <= Math.min(gw - 1, Math.floor((r.x1 + 24) / C)); x++) for (let y = Math.max(0, Math.floor((r.y0 - 24) / C)); y <= Math.min(gh - 1, Math.floor((r.y1 + 24) / C)); y++) blk[id(x, y)] = 1; });
      [RA, RB].forEach(r => { for (let x = Math.max(0, Math.floor(r.x0 / C)); x <= Math.min(gw - 1, Math.floor(r.x1 / C)); x++) for (let y = Math.max(0, Math.floor(r.y0 / C)); y <= Math.min(gh - 1, Math.floor(r.y1 / C)); y++) blk[id(x, y)] = 0; });
      const cl = v => Math.max(0, Math.min(v, 1e9)), s = id(Math.min(gw - 1, cl(Math.floor(RA.cx / C))), Math.min(gh - 1, cl(Math.floor(RA.cy / C)))), z = id(Math.min(gw - 1, cl(Math.floor(RB.cx / C))), Math.min(gh - 1, cl(Math.floor(RB.cy / C))));
      const g = new Float64Array(gw * gh).fill(Infinity), von = new Int32Array(gw * gh).fill(-1), zu = new Uint8Array(gw * gh), zx = z % gw, zy = (z / gw) | 0;
      const hz = c => { const dx = Math.abs(c % gw - zx), dy = Math.abs(((c / gw) | 0) - zy); return dx + dy - .586 * Math.min(dx, dy); };
      const heap = [], push = (c, f) => { heap.push([f, c]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
      g[s] = 0; push(s, hz(s));
      while (heap.length) { const [, c] = pop(); if (c === z) break; if (zu[c]) continue; zu[c] = 1; const cx = c % gw, cy = (c / gw) | 0;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { if (!dx && !dy) continue; const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const n = id(x, y); if (blk[n] || zu[n]) continue;
          const ng = g[c] + (dx && dy ? 1.414 : 1); if (ng < g[n]) { g[n] = ng; von[n] = c; push(n, ng + hz(n)); } } }
      if (von[z] < 0) return null;
      let pts = []; for (let c = z; c >= 0; c = von[c]) pts.push({ x: (c % gw) * C + C / 2, y: ((c / gw) | 0) * C + C / 2 }); pts.reverse();
      pts[0] = { x: RA.cx, y: RA.cy }; pts[pts.length - 1] = { x: RB.cx, y: RB.cy };
      const zug = [pts[0]]; for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && treffer([pts[i], pts[j]], obs, PAD + 2)) j--; zug.push(pts[j]); i = j; } /* straffen */
      let a = 1; while (a < zug.length - 1 && drin(zug[a], RA, 4)) a++; let b = zug.length - 2; while (b > 0 && drin(zug[b], RB, 4)) b--;
      const P = [raus(RA, zug[a - 1], zug[a])].concat(zug.slice(a, b + 1), [raus(RB, zug[b + 1], zug[b])]);
      let d = `M${P[0].x},${P[0].y}`; for (let i = 1; i < P.length - 1; i++) { const p = P[i - 1], q = P[i], r = P[i + 1], l1 = Math.hypot(q.x - p.x, q.y - p.y), l2 = Math.hypot(r.x - q.x, r.y - q.y), rr = Math.min(18, l1 / 2, l2 / 2);
        d += ` L${q.x + (p.x - q.x) * rr / l1},${q.y + (p.y - q.y) * rr / l1} Q${q.x},${q.y} ${q.x + (r.x - q.x) * rr / l2},${q.y + (r.y - q.y) * rr / l2}`; }
      const e = P[P.length - 1]; return d + ` L${e.x},${e.y}`;
    }
    const kanten = () => { const plak = [], R = new Map([...board.querySelectorAll('.mk-n')].map(el => [el.dataset.k, kRect(el)]));
      L.forEach((l, i) => {
      const g = board.querySelector(`[data-e="${i}"]`), RA = R.get(l.a), RB = R.get(l.b); if (!g || !RA || !RB) return;
      const obs = [...R.values()].filter(r => r !== RA && r !== RB);
      const bo = bogen(RA, RB, obs, l.bieg); let d = bo && bo.d;
      if (!bo || bo.hit) { const ra = raster(RA, RB, obs); if (ra) d = ra; }
      const path = g.querySelector('path'); path.setAttribute('d', d);
      /* Plakette in die Mitte; liegt dort schon eine andere, entlang des Pfeils ausweichen */
      let m = { x: 0, y: 0 }; try { const tl = path.getTotalLength();
        for (const f of [.5, .42, .58, .34, .66, .27, .73, .2, .8]) { const q = path.getPointAtLength(tl * f); if (!m.x) m = q; if (plak.every(o => Math.hypot(o.x - q.x, o.y - q.y) > 40)) { m = q; break; } } } catch (e) { }
      plak.push(m);
      const bd = board.querySelector(`[data-b="${i}"]`); if (bd) bd.setAttribute('transform', `translate(${m.x},${m.y})`); /* Plaketten liegen in einer eigenen obersten Ebene */
    }); };
    /* Überlappungen mit den echten Kartengrößen auflösen (selbst verschobene Karten bleiben, wo sie sind).
       Erst wenn die Fläche sichtbar ist – beim Zeichnen kann die Ansicht noch verborgen sein (Größe 0). */
    const fit = () => { if (!board.offsetWidth || drag) return;
    const els = [...board.querySelectorAll('.mk-n')], R = els.map(el => ({ el, fix: !!POS[el.dataset.k], x: +el.dataset.x, y: +el.dataset.y, w: el.offsetWidth / 2 + 22, h: el.offsetHeight / 2 + 20 }));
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
.mk-e-warn path{stroke:#FF4D4D;stroke-width:6}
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
html.gx-embed #mkarte{color:#F6ECF3}html.gx-embed .mk-reset{border-color:rgba(246,236,243,.35)}
html.gx-embed.gx-hell #mkarte,html.light #mkarte{color:#26001D}html.gx-embed.gx-hell .mk-reset{border-color:rgba(38,0,29,.3)}
html.gx-hell .mk-board,html.light .mk-board{background-color:#F3E6EF;background-image:radial-gradient(rgba(94,0,71,.09) 1px,transparent 1.2px);border-color:rgba(94,0,71,.15)}
html.gx-hell .mk-et,html.light .mk-et{fill:#26001D;stroke:#F3E6EF}`;
  document.head.appendChild(css);
  try { render(); } catch (e) { }
})();
