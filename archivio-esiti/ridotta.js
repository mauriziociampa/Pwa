/* ============================================================
   Forme ridotte dei questionari e confronto con la forma completa
   ------------------------------------------------------------
   1) Importazione: i file delle PWA compilati in forma ridotta (campo "forma": "ridotta")
      vengono accettati; il punteggio è la STIMA del punteggio completo ottenuta dalla somma
      delle sole voci somministrate con una conversione lineare (pendenza × somma + intercetta).
   2) Scheda «Forma ridotta»: per i pazienti che hanno già svolto la forma completa calcola
      quello che avrebbe dato la forma ridotta con le stesse risposte e mostra gli scostamenti
      (media, limiti di concordanza, correlazione, concordanza di fascia e di soglia), con
      esportazione in Excel.
   Voci e conversioni: campione clinico di circa 150 pazienti (selezione delle voci con r ≥ 0,95
   rispetto al punteggio completo, validazione incrociata). NON sono ancora validate su un
   campione indipendente: le stime vanno lette come indicative.
   Per cambiare voci o coefficienti di un test modifica RID_SPEC qui sotto.
   ============================================================ */
'use strict';

const RID_BANDS = (t, v) => t.bands.find(b => v <= b.max).label;
const RID_SPEC = {
  isi: {
    nItems: 7, range: [0, 4], voci: 5,
    parts: [{ key: 'totale', voci: [1, 2, 3, 6, 7], a: 1.268, b: 2.803, lo: 0, hi: 28, dec: 0 }],
    cat: (t, s) => RID_BANDS(t, s.totale),
    metrics: [{ key: 'totale', label: 'Totale (0–28)', dec: 0, cut: { f: v => v >= 15, label: '≥ 15' } }],
  },
  ess: {
    nItems: 8, range: [0, 3],
    parts: [{ key: 'totale', voci: [1, 2, 4, 5, 7], a: 1.203, b: -0.370, lo: 0, hi: 24, dec: 0 }],
    cat: (t, s) => RID_BANDS(t, s.totale),
    metrics: [{ key: 'totale', label: 'Totale (0–24)', dec: 0, cut: { f: v => v > 10, label: '> 10' } }],
  },
  shi: {
    nItems: 13, range: [0, 4],
    parts: [{ key: 'totale', voci: [2, 5, 6, 7, 9, 10, 11, 12, 13], a: 1.148, b: 2.492, lo: 0, hi: 52, dec: 0 }],
    cat: (t, s) => RID_BANDS(t, s.totale),
    metrics: [{ key: 'totale', label: 'Totale (0–52)', dec: 0, cut: null }],
  },
  dbas16: {
    nItems: 16, range: [0, 10],
    parts: [{ key: 'totale', voci: [2, 4, 5, 6, 8, 10, 11, 13, 14, 16], a: 0.091, b: 0.557, lo: 0, hi: 10, dec: 2 }],
    cat: (t, s) => (s.totale > t.threshold ? 'Credenze disfunzionali clinicamente rilevanti (media > 3,8)' : 'Credenze entro il range non clinico (media ≤ 3,8)'),
    metrics: [{ key: 'totale', label: 'Media (0–10)', dec: 2, cut: { f: v => v > 3.8, label: '> 3,8' } }],
  },
  psas: {
    nItems: 16, range: [1, 5],
    parts: [
      { key: 'cognitiva', voci: [1, 3, 7, 8], a: 1.766, b: 3.098, lo: 8, hi: 40, dec: 0 },
      { key: 'somatica', voci: [10, 11, 13, 16], a: 1.773, b: 1.349, lo: 8, hi: 40, dec: 0 },
    ],
    derive: s => { s.totale = s.cognitiva + s.somatica; },
    cat: (t, s) => {
      const oltre = [s.cognitiva >= 20 && 'cognitiva', s.somatica >= 14 && 'somatica'].filter(Boolean);
      return oltre.length ? `Attivazione ${oltre.join(' e ')} clinicamente rilevante` : 'Attivazione cognitiva e somatica sotto le soglie';
    },
    metrics: [
      { key: 'cognitiva', label: 'Cognitiva (8–40)', dec: 0, cut: { f: v => v >= 20, label: '≥ 20' } },
      { key: 'somatica', label: 'Somatica (8–40)', dec: 0, cut: { f: v => v >= 14, label: '≥ 14' } },
      { key: 'totale', label: 'Totale (16–80)', dec: 0, cut: null },
    ],
  },
  psqi: {
    custom: true, keys: ['q1', 'q2', 'q3', 'q4', 'q5a', 'q7', 'q8', 'q9'],
    parts: [{ key: 'globale', a: 1.107, b: 2.697, lo: 0, hi: 21, dec: 0 }],
    cat: (t, s) => (s.globale > t.threshold ? 'Cattiva qualità del sonno (globale > 5)' : 'Buona qualità del sonno (globale ≤ 5)'),
    metrics: [{ key: 'globale', label: 'Globale (0–21)', dec: 0, cut: { f: v => v > 5, label: '> 5' } }],
  },
};
RID_SPEC.isi.voci = 5; RID_SPEC.ess.voci = 5; RID_SPEC.shi.voci = 9; RID_SPEC.dbas16.voci = 10; RID_SPEC.psas.voci = 8; RID_SPEC.psqi.voci = 8;

const ridClip = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ridRound = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

/* PSQI: componenti calcolabili con le sole domande della forma ridotta (stessi criteri del modulo PSQI) */
function ridPsqiComp(raw) {
  const bin3 = (s, cuts) => (s === 0 ? 0 : s <= cuts[0] ? 1 : s <= cuts[1] ? 2 : 3);
  const q2s = raw.q2 <= 15 ? 0 : raw.q2 <= 30 ? 1 : raw.q2 <= 60 ? 2 : 3;
  const c2 = bin3(q2s + raw.q5a, [2, 4]);
  const h = raw.q4, c3 = h > 7 ? 0 : h >= 6 ? 1 : h >= 5 ? 2 : 3;
  const toMin = t => { const [hh, mm] = t.split(':').map(Number); return hh * 60 + mm; };
  let bed = toMin(raw.q3) - toMin(raw.q1); if (bed <= 0) bed += 1440;
  let eff = (h / (bed / 60)) * 100; if (eff > 100) eff = 100;
  const c4 = eff >= 85 ? 0 : eff >= 75 ? 1 : eff >= 65 ? 2 : 3;
  const c6 = raw.q7, c7 = bin3(raw.q8 + raw.q9, [2, 4]);
  return { c2, c3, c4, c6, c7, oreLetto: bed / 60, efficienza: eff, somma: c2 + c3 + c4 + c6 + c7 };
}

/* Stima dei punteggi dalle sole voci della forma ridotta (raw completo o ridotto) */
function ridEstimate(t, spec, raw) {
  const s = {}; t.scores.forEach(x => { s[x.key] = null; });
  let somma = 0;
  if (spec.custom) {
    const c = ridPsqiComp(raw);
    Object.assign(s, { c2: c.c2, c3: c.c3, c4: c.c4, c6: c.c6, c7: c.c7, oreLetto: c.oreLetto, efficienza: c.efficienza });
    const p = spec.parts[0]; somma = c.somma;
    s[p.key] = ridRound(ridClip(p.a * c.somma + p.b, p.lo, p.hi), p.dec);
  } else {
    for (const p of spec.parts) {
      const sm = p.voci.reduce((x, n) => x + raw[`i${n}`], 0); somma += sm;
      s[p.key] = ridRound(ridClip(p.a * sm + p.b, p.lo, p.hi), p.dec);
    }
    if (spec.derive) spec.derive(s);
  }
  return { scores: s, category: spec.cat(t, s), somma };
}

/* Importazione: accetta i record in forma ridotta */
function ridParse(t, spec, rec) {
  const raw = { _forma: 'ridotta' };
  if (spec.custom) {
    const a = rec.answers;
    if (!a || typeof a !== 'object' || Array.isArray(a)) throw new Error(`${t.name}: formato risposte non riconosciuto`);
    raw.q1 = checkTime(a.q1, 'PSQI Q1'); raw.q2 = checkNum(a.q2, 0, 600, 'PSQI Q2');
    raw.q3 = checkTime(a.q3, 'PSQI Q3'); raw.q4 = checkNum(a.q4, 0, 24, 'PSQI Q4');
    raw.q5a = checkInt(a.q5a, 0, 3, 'PSQI Q5A');
    for (const k of ['q7', 'q8', 'q9']) raw[k] = checkInt(a[k], 0, 3, `PSQI ${k.toUpperCase()}`);
    return raw;
  }
  const a = rec.answers;
  if (!Array.isArray(a) || a.length !== spec.nItems) throw new Error(`${t.name}: attese ${spec.nItems} risposte`);
  const kept = new Set(spec.parts.flatMap(p => p.voci));
  a.forEach((v, i) => {
    const n = i + 1;
    if (kept.has(n)) raw[`i${n}`] = checkInt(v, spec.range[0], spec.range[1], `${t.name} item ${n}`);
    else if (v !== null && v !== undefined) throw new Error(`${t.name}: forma ridotta, l'item ${n} dovrebbe essere vuoto`);
  });
  return raw;
}

/* Installa il supporto alla forma ridotta nei moduli test (da chiamare dopo la registrazione dei moduli) */
(function installRid() {
  for (const [id, spec] of Object.entries(RID_SPEC)) {
    const t = testById(id); if (!t || t._rid) continue;
    t._rid = spec;
    const parse0 = t.parse, score0 = t.score;
    t.parse = function (record) { return record && record.forma === 'ridotta' ? ridParse(t, spec, record) : parse0.call(this, record); };
    t.score = function (raw) {
      if (!(raw && raw._forma === 'ridotta')) return score0.call(this, raw);
      const e = ridEstimate(t, spec, raw);
      const nv = spec.voci;
      return { scores: e.scores, category: e.category, notes: [`FORMA RIDOTTA (${nv} voci su ${spec.custom ? 14 : spec.nItems}): punteggio STIMATO con conversione lineare; sottoscale e dettagli non calcolabili`] };
    };
  }
})();
const ridIsRid = a => !!(a && a.raw && a.raw._forma === 'ridotta');

/* ---------- Statistiche di confronto ---------- */
function ridPearson(x, y) {
  const n = x.length; if (n < 3) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
function ridKappa(a, b) {   // a, b: array di booleani
  const n = a.length; if (!n) return null;
  let tt = 0, tf = 0, ft = 0, ff = 0;
  for (let i = 0; i < n; i++) { if (a[i] && b[i]) tt++; else if (a[i]) tf++; else if (b[i]) ft++; else ff++; }
  const po = (tt + ff) / n, pe = ((tt + tf) * (tt + ft) + (ft + ff) * (tf + ff)) / (n * n);
  return pe === 1 ? null : (po - pe) / (1 - pe);
}
function ridSummary(rows, metric) {
  const full = rows.map(r => r.m[metric.key].full), est = rows.map(r => r.m[metric.key].est);
  const d = rows.map((r, i) => est[i] - full[i]), n = d.length;
  const st = stats(d);
  const out = { n, meanFull: stats(full).mean, meanEst: stats(est).mean, bias: st.mean, sd: st.sd, mae: n ? d.reduce((a, b) => a + Math.abs(b), 0) / n : null, r: ridPearson(full, est) };
  out.loaLo = st.sd != null ? st.mean - 1.96 * st.sd : null; out.loaHi = st.sd != null ? st.mean + 1.96 * st.sd : null;
  out.catOk = n ? rows.filter(r => r.catOk).length / n : null;
  if (metric.cut) {
    const cf = full.map(v => metric.cut.f(v)), ce = est.map(v => metric.cut.f(v));
    out.cutOk = n ? cf.filter((v, i) => v === ce[i]).length / n : null;
    out.kappa = ridKappa(cf, ce);
    const pos = cf.filter(Boolean).length, neg = n - pos;
    out.sens = pos ? cf.filter((v, i) => v && ce[i]).length / pos : null;
    out.spec = neg ? cf.filter((v, i) => !v && !ce[i]).length / neg : null;
    out.nPos = pos;
  }
  return out;
}
function ridRowsFor(t, tpFilter) {
  const spec = t._rid; if (!spec) return [];
  const rows = [];
  for (const a of sortAdmins(S.admins.filter(x => x.testId === t.id))) {
    if (ridIsRid(a)) continue;
    if (tpFilter && a.timepoint !== tpFilter) continue;
    const p = patientById(a.patientId); if (!p) continue;
    let full, est;
    try { full = t.score(a.raw); est = ridEstimate(t, spec, a.raw); } catch (e) { continue; }
    const m = {};
    for (const mt of spec.metrics) {
      const fv = full.scores[mt.key], ev = est.scores[mt.key];
      if (typeof fv !== 'number' || typeof ev !== 'number') continue;
      m[mt.key] = { full: fv, est: ev, diff: ev - fv, cutFull: mt.cut ? mt.cut.f(fv) : null, cutEst: mt.cut ? mt.cut.f(ev) : null };
    }
    if (!spec.metrics.every(mt => m[mt.key])) continue;
    rows.push({ a, p, m, somma: est.somma, catFull: full.category, catEst: est.category, catOk: full.category === est.category });
  }
  return rows;
}

/* ---------- Scheda «Forma ridotta» ---------- */
const ridPct = v => (v == null ? '—' : fmtNum(v * 100, 0) + '%');
const ridSign = (v, d) => (v == null ? '—' : (v > 0 ? '+' : '') + fmtNum(v, d));
function ridView(tpFilter) {
  const tests = TESTS.filter(t => t._rid);
  const tps = [...new Set(S.admins.map(a => a.timepoint).filter(Boolean))].sort((x, y) => tpIndex(x) - tpIndex(y));
  let h = `<div class="row"><h1>Forma ridotta: confronto con la completa</h1><div class="spacer"></div>
    <select id="rtp"><option value="">Tutti i timepoint</option>${tps.map(x => `<option value="${esc(x)}" ${x === tpFilter ? 'selected' : ''}>${esc(tpLabel(x))}</option>`).join('')}</select>
    <button id="rxl">Esporta in Excel</button></div>
    <p class="sub">Per i pazienti che hanno già svolto la forma completa, il punteggio che avrebbe dato la forma ridotta con le <b>stesse risposte</b> (somma delle voci mantenute convertita con una retta) confrontato con quello vero.</p>
    <div class="card" style="border-left:4px solid var(--warn)"><small>Voci e conversioni derivano da circa 150 pazienti e <b>non sono ancora validate su un campione indipendente</b>: le stime vanno lette come indicative. Il confronto qui sotto, sui dati dell'archivio, è proprio il modo per controllarle. Scostamento = ridotta − completa.</small></div>`;
  let any = false;
  for (const t of tests) {
    const spec = t._rid, rows = ridRowsFor(t, tpFilter);
    if (!rows.length) { h += `<h2>${esc(t.name)}</h2><p class="muted">Nessuna somministrazione completa${tpFilter ? ' a questo timepoint' : ''}.</p>`; continue; }
    any = true;
    const sums = spec.metrics.map(mt => [mt, ridSummary(rows, mt)]);
    h += `<h2>${esc(t.name)} <span class="muted" style="font-weight:400;font-size:.85rem">· ${spec.voci} voci su ${spec.custom ? 14 : spec.nItems} · ${rows.length} somministrazioni di ${new Set(rows.map(r => r.p.id)).size} pazienti</span></h2>
    <div class="table-wrap"><table><thead><tr><th>Misura</th><th class="num">n</th><th class="num">Media completa</th><th class="num">Media ridotta</th><th class="num">Scostamento medio</th><th class="num">Limiti di concordanza 95%</th><th class="num">Errore assoluto medio</th><th class="num">r</th><th class="num">Stessa fascia</th><th class="num">Stessa classe (soglia)</th><th class="num">κ</th><th class="num">Sens.</th><th class="num">Spec.</th></tr></thead><tbody>
    ${sums.map(([mt, s]) => `<tr><td><strong>${esc(mt.label)}</strong>${mt.cut ? `<br><span class="muted" style="font-size:.78rem">soglia ${esc(mt.cut.label)}</span>` : ''}</td><td class="num">${s.n}</td><td class="num">${fmtNum(s.meanFull, mt.dec + 1)}</td><td class="num">${fmtNum(s.meanEst, mt.dec + 1)}</td><td class="num"><strong>${ridSign(s.bias, mt.dec + 1)}</strong></td><td class="num">${s.loaLo == null ? '—' : `${fmtNum(s.loaLo, mt.dec + 1)} / ${ridSign(s.loaHi, mt.dec + 1)}`}</td><td class="num">${fmtNum(s.mae, mt.dec + 1)}</td><td class="num">${s.r == null ? '—' : fmtNum(s.r, 2)}</td><td class="num">${ridPct(s.catOk)}</td><td class="num">${mt.cut ? ridPct(s.cutOk) : '—'}</td><td class="num">${mt.cut && s.kappa != null ? fmtNum(s.kappa, 2) : '—'}</td><td class="num">${mt.cut ? ridPct(s.sens) : '—'}</td><td class="num">${mt.cut ? ridPct(s.spec) : '—'}</td></tr>`).join('')}
    </tbody></table></div>
    <details style="margin:8px 0 22px"><summary>Dettaglio per paziente (${rows.length})</summary>
    <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Paziente</th><th>Timepoint</th><th>Data</th>${spec.metrics.map(mt => `<th class="num">${esc(mt.label)}<br><span class="muted" style="font-weight:400">compl. → ridotta (scost.)</span></th>`).join('')}<th>Fascia</th></tr></thead><tbody>
    ${rows.map(r => `<tr class="click" data-p="${r.p.id}"><td><strong>${esc(r.p.code)}</strong></td><td>${esc(tpShort(r.a.timepoint))}</td><td>${fmtDate(r.a.date)}</td>${spec.metrics.map(mt => { const c = r.m[mt.key]; const flip = mt.cut && c.cutFull !== c.cutEst; return `<td class="num">${fmtNum(c.full, mt.dec)} → ${fmtNum(c.est, mt.dec)} <span class="muted">(${ridSign(c.diff, mt.dec)})</span>${flip ? ' <span class="badge err" title="La soglia dà un esito diverso">soglia ≠</span>' : ''}</td>`; }).join('')}<td>${r.catOk ? '<span class="badge ok">concorde</span>' : `<span class="badge warn" title="${esc(r.catFull)} → ${esc(r.catEst)}">diversa</span>`}</td></tr>`).join('')}
    </tbody></table></div></details>`;
  }
  if (!any) h += `<div class="card empty">Nessuna somministrazione completa nell'archivio: il confronto compare dopo aver importato le compilazioni complete.</div>`;
  h += `<p class="muted" style="font-size:.8rem">Limiti di concordanza = scostamento medio ± 1,96 DS (Bland–Altman). κ, sensibilità e specificità si riferiscono alla classificazione rispetto alla soglia, assumendo la forma completa come riferimento. Con pochi pazienti le stime sono molto instabili.</p>`;
  return h;
}
function ridExport(tpFilter) {
  const wb = XLSX.utils.book_new(), tests = TESTS.filter(t => t._rid);
  const sumRows = [], detRows = [];
  for (const t of tests) {
    const spec = t._rid, rows = ridRowsFor(t, tpFilter);
    for (const mt of spec.metrics) {
      if (!rows.length) continue;
      const s = ridSummary(rows, mt), d = mt.dec + 3;
      sumRows.push({ test: t.name, misura: mt.label, voci_ridotta: spec.voci, n: s.n, media_completa: roundTo(s.meanFull, d), media_ridotta: roundTo(s.meanEst, d), scostamento_medio: roundTo(s.bias, d), ds_scostamento: roundTo(s.sd, d),
        limite_inf_95: roundTo(s.loaLo, d), limite_sup_95: roundTo(s.loaHi, d), errore_assoluto_medio: roundTo(s.mae, d), r: roundTo(s.r, 3), concordanza_fascia: roundTo(s.catOk, 3),
        soglia: mt.cut ? mt.cut.label : '', concordanza_soglia: mt.cut ? roundTo(s.cutOk, 3) : null, kappa: mt.cut ? roundTo(s.kappa, 3) : null, sensibilita: mt.cut ? roundTo(s.sens, 3) : null, specificita: mt.cut ? roundTo(s.spec, 3) : null, n_positivi_completa: mt.cut ? s.nPos : null });
    }
    for (const r of rows) for (const mt of spec.metrics) {
      const c = r.m[mt.key];
      detRows.push({ codice: r.p.code, gruppo: r.p.gruppo || '', test: t.name, timepoint: r.a.timepoint || '', data: localDate(r.a.date), misura: mt.label, somma_voci_ridotta: r.somma,
        completa: roundTo(c.full, mt.dec + 3), ridotta_stimata: roundTo(c.est, mt.dec + 3), scostamento: roundTo(c.diff, mt.dec + 3), soglia: mt.cut ? mt.cut.label : '',
        sopra_soglia_completa: mt.cut ? (c.cutFull ? 'sì' : 'no') : '', sopra_soglia_ridotta: mt.cut ? (c.cutEst ? 'sì' : 'no') : '', soglia_concorde: mt.cut ? (c.cutFull === c.cutEst ? 'sì' : 'no') : '',
        fascia_completa: r.catFull, fascia_ridotta: r.catEst, fascia_concorde: r.catOk ? 'sì' : 'no' });
    }
  }
  const leg = [['Archivio Esiti – confronto forma ridotta / forma completa, ' + fmtDate(new Date().toISOString())], [tpFilter ? `Timepoint: ${tpFilter}` : 'Tutti i timepoint'], [],
    ['Ridotta stimata', 'Somma delle sole voci mantenute convertita con una retta (pendenza × somma + intercetta) sul punteggio della forma completa; calcolata dalle stesse risposte della forma completa.'],
    ['Scostamento', 'ridotta − completa.'], ['Limiti di concordanza', 'scostamento medio ± 1,96 DS (Bland–Altman).'],
    ['κ / sensibilità / specificità', 'Classificazione rispetto alla soglia clinica del test, con la forma completa come riferimento.'],
    ['Attenzione', 'Voci e coefficienti derivano da circa 150 pazienti (validazione incrociata) e non sono ancora validati su un campione indipendente.']];
  const wsL = XLSX.utils.aoa_to_sheet(leg); wsL['!cols'] = [{ wch: 28 }, { wch: 120 }];
  XLSX.utils.book_append_sheet(wb, wsL, 'Legenda');
  XLSX.utils.book_append_sheet(wb, sumRows.length ? XLSX.utils.json_to_sheet(sumRows) : XLSX.utils.aoa_to_sheet([['Nessun dato']]), 'Riepilogo');
  XLSX.utils.book_append_sheet(wb, detRows.length ? XLSX.utils.json_to_sheet(detRows, { cellDates: true, dateNF: 'dd/mm/yyyy' }) : XLSX.utils.aoa_to_sheet([['Nessun dato']]), 'Dettaglio');
  for (const n of ['Riepilogo', 'Dettaglio']) autoWidth(wb.Sheets[n]);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true });
  download(`confronto_forma_ridotta${tpFilter ? '_' + tpFilter : ''}_${today()}.xlsx`, new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  toast('File Excel generato');
}
/* chiamata da app.js all'avvio, prima del primo render */
function RID_INIT(routes) {
  routes.ridotta = (tp = '') => {
    const v = $('#view'); v.innerHTML = ridView(tp);
    $('#rtp').onchange = e => { location.hash = e.target.value ? `ridotta/${encodeURIComponent(e.target.value)}` : 'ridotta'; };
    $('#rxl').onclick = () => ridExport(tp);
    $$('#view tr.click').forEach(tr => tr.onclick = () => { location.hash = `paziente/${tr.dataset.p}`; });
  };
}
