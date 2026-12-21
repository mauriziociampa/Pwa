/* ============================================================
   Report sintetico di tutti i test
   Per ogni test: distribuzione dei pazienti nelle categorie diagnostiche/interpretative
   e pochi dati chiave. Si apre dalla pagina «Test» (pulsante «Report sintetico»).
   Per aggiungere o cambiare gli indicatori di un test modifica SINT qui sotto:
     cat    (scores, category) -> etichetta di categoria (default: la categoria del modulo)
     order  elenco ordinato delle categorie (default: le fasce «bands» del modulo)
     zero   true = mostra anche le categorie con 0 pazienti (default: sì se il modulo ha le fasce)
     key    indicatori numerici: {s:'chiaveDelPunteggio', l:'etichetta'} oppure {raw:'chiaveItem', l:'etichetta', d:decimali}
     rates  quote di pazienti: {l:'etichetta', f:(raw, scores, category) => booleano}
   I test senza voce in SINT mostrano solo la categoria e il punteggio principale.
   ============================================================ */
'use strict';
const cutAt = sep => (s, c) => String(c).split(sep)[0];
const areaIn = nome => (raw, s, c) => String(c).includes('da approfondire:') && String(c).split('da approfondire:')[1].includes(nome);
const SINT = {
  isi: { key: [{ s: 'totale' }] },
  psqi: {
    key: [{ s: 'globale' }, { s: 'efficienza', l: 'Efficienza del sonno (%)' }, { raw: 'q4', l: 'Ore di sonno effettivo (Q4)', d: 1 }],
    rates: [
      { l: 'Efficienza del sonno < 85%', f: (r, s) => s.efficienza < 85 },
      { l: 'Sonno effettivo < 6 ore', f: r => r.q4 < 6 },
      { l: 'Latenza > 30 minuti', f: r => r.q2 > 30 },
      { l: 'Farmaci per dormire ≥ 1 volta a settimana', f: r => r.q7 >= 2 },
    ],
  },
  dbas16: { key: [{ s: 'totale' }, { s: 'conseguenze' }, { s: 'preoccupazione' }] },
  ess: { key: [{ s: 'totale' }] },
  shi: { key: [{ s: 'totale' }, { s: 'attivazione' }, { s: 'routine' }] },
  meqr: { key: [{ s: 'totale' }] },
  msq: {
    cat: cutAt(' · '),
    key: [{ s: 'totale' }, { s: 'sonno' }, { s: 'veglia' }],
    rates: [{ l: 'Sottoscala Sonno oltre il cut-off (> 16)', f: (r, s) => s.sonno > 16 }, { l: 'Sottoscala Veglia oltre il cut-off (> 14)', f: (r, s) => s.veglia > 14 }],
  },
  psas: {
    key: [{ s: 'cognitiva' }, { s: 'somatica' }],
    rates: [{ l: 'Attivazione cognitiva ≥ 20', f: (r, s) => s.cognitiva >= 20 }, { l: 'Attivazione somatica ≥ 14', f: (r, s) => s.somatica >= 14 }],
  },
  qsd: {
    cat: cutAt(' · '),
    order: ['Nessun disturbo di insonnia (ND)', 'Disturbi di insonnia senza i criteri di durata e frequenza (SC)', 'Insonnia secondo i criteri DSM-IV e ICSD-R (I)'],
    zero: true,
    key: [{ s: 'nAree' }],
    rates: ['sonno non ristoratore', 'eccessiva sonnolenza', 'apnee nel sonno', 'parasonnie', 'russamento'].map(n => ({ l: `Area da approfondire: ${n}`, f: areaIn(n) })),
  },
  fss: { cat: cutAt(' – '), key: [{ s: 'media9' }], rates: [{ l: 'FSS-9 ≥ 4 (cut-off classico)', f: (r, s) => s.cutoff4 === 1 }] },
  rusated: { order: [0, 1, 2, 3, 4, 5, 6].map(n => `${n}/6 dimensioni favorevoli`), key: [{ s: 'totale' }, { s: 'favorevoli' }] },
  anamnesi: {
    cat: cutAt(' · '),
    order: ['Nessun sintomo di insonnia (B1–B4)', '1 sintomo di insonnia (B1–B4)', '2 sintomi di insonnia (B1–B4)', '3 sintomi di insonnia (B1–B4)', '4 sintomi di insonnia (B1–B4)', 'Sezione B non compilata'],
    key: [{ s: 'preoccupazione' }, { s: 'nSintomi' }],
    rates: ['sonnolenza', 'russamento', 'apnee', 'gambe senza riposo'].map(n => ({ l: `Da approfondire: ${n}`, f: areaIn(n) })),
  },
  diario: {
    cat: s => (s.se == null ? 'SE non calcolabile' : s.se >= 85 ? 'Efficienza del sonno media ≥ 85%' : 'Efficienza del sonno media < 85%'),
    order: ['Efficienza del sonno media ≥ 85%', 'Efficienza del sonno media < 85%', 'SE non calcolabile'],
    key: [{ s: 'se' }, { s: 'tst' }, { s: 'sol' }, { s: 'waso' }, { s: 'bsri' }, { s: 'wisq' }, { s: 'wisqc' }],
  },
};

/* Campione di somministrazioni per un test: prima per paziente, tutte, o un timepoint */
function sintSample(t, group, samp) {
  const { ad } = testData(t, group);
  if (samp === 'all') return ad;
  if (samp === 'first') {
    const m = new Map();
    [...ad].sort((a, b) => a.date.localeCompare(b.date)).forEach(a => { if (!m.has(a.patientId)) m.set(a.patientId, a); });
    return [...m.values()];
  }
  return ad.filter(a => a.timepoint === samp);
}

const mdec = d => (d === 0 ? 1 : d);   // decimali di media e DS: uno in più solo per i punteggi interi
function sintBlock(t, list) {
  const sp = SINT[t.id] || {};
  const rs = list.map(a => ({ a, r: result(a) }));
  const N = rs.length;
  const pct = n => (N ? Math.round(n / N * 100) : 0);
  const catOf = sp.cat || ((s, c) => c);
  const catList = rs.map(x => catOf(x.r.scores, x.r.category));
  const order = sp.order || (t.bands ? t.bands.map(b => b.label) : []);
  const showZero = sp.zero !== undefined ? sp.zero : !!t.bands;
  const seen = [...new Set(catList)];
  let cats = [...order.filter(c => showZero || seen.includes(c)), ...seen.filter(c => !order.includes(c)).sort((a, b) => a.localeCompare(b, 'it', { numeric: true }))];
  const maxN = Math.max(1, ...cats.map(c => catList.filter(x => x === c).length));
  let h = `<div class="block"><h2>${esc(t.name)} · ${esc(t.fullName)}</h2><p class="small">${new Set(list.map(a => a.patientId)).size} pazienti · ${N} somministrazioni considerate</p>`;
  h += `<table><thead><tr><th>Categoria</th><th class="num" style="width:11%">n</th><th class="num" style="width:11%">%</th><th style="width:30%"></th></tr></thead><tbody>
    ${cats.map(c => { const n = catList.filter(x => x === c).length; return `<tr><td>${esc(c)}</td><td class="num">${n}</td><td class="num">${pct(n)}%</td><td><div class="bar" style="width:${Math.round(n / maxN * 100)}%"></div></td></tr>`; }).join('')}
    </tbody></table>`;
  // dati chiave numerici
  const keys = sp.key || [{ s: t.scores[0].key }];
  const rows = keys.map(k => {
    let label, dec, vals;
    if (k.raw) { label = k.l; dec = k.d || 0; vals = rs.map(x => x.a.raw[k.raw]); }
    else { const sc = t.scores.find(s => s.key === k.s); label = k.l || sc.label; dec = sc.decimals; vals = rs.map(x => x.r.scores[k.s]); }
    const st = stats(vals);
    return `<tr><td>${esc(label)}</td><td class="num">${st.n}</td><td class="num">${fmtNum(st.mean, mdec(dec))}</td><td class="num">${fmtNum(st.sd, mdec(dec))}</td><td class="num">${fmtNum(st.median, dec)}</td><td class="num">${st.n ? `${fmtNum(st.min, dec)}–${fmtNum(st.max, dec)}` : '—'}</td></tr>`;
  });
  h += `<table style="margin-top:6px"><thead><tr><th>Dato chiave</th><th class="num">n</th><th class="num">Media</th><th class="num">DS</th><th class="num">Mediana</th><th class="num">Min–Max</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  // quote
  if (sp.rates && sp.rates.length) {
    h += `<table style="margin-top:6px"><thead><tr><th>Quota di pazienti</th><th class="num" style="width:11%">n</th><th class="num" style="width:11%">%</th></tr></thead><tbody>
      ${sp.rates.map(q => { let n = 0; rs.forEach(x => { try { if (q.f(x.a.raw, x.r.scores, x.r.category)) n++; } catch (e) { /* dato mancante */ } }); return `<tr><td>${esc(q.l)}</td><td class="num">${n}</td><td class="num">${pct(n)}%</td></tr>`; }).join('')}
      </tbody></table>`;
  }
  return h + '</div>';
}

function printSintetico(group, samp) {
  const used = TESTS.map(t => ({ t, list: sintSample(t, group, samp) })).filter(x => x.list.length);
  if (!used.length) { toast('Nessun dato da stampare'); return; }
  const allPats = new Set(used.flatMap(x => x.list.map(a => a.patientId)));
  const sampLabel = samp === 'first' ? 'prima somministrazione di ciascun paziente' : samp === 'all' ? 'tutte le somministrazioni' : `timepoint ${tpLabel(samp)}`;
  let h = reportHead('Report sintetico dei test', `${group ? `gruppo ${esc(group)} · ` : ''}${allPats.size} pazienti · ${esc(sampLabel)}`);
  // riepilogo iniziale
  h += `<h2>Riepilogo</h2><table><thead><tr><th>Test</th><th class="num">Pazienti</th><th>Punteggio principale</th><th class="num">Media ± DS</th><th>Categoria più frequente</th></tr></thead><tbody>`;
  for (const { t, list } of used) {
    try {
      const sp = SINT[t.id] || {}, catOf = sp.cat || ((s, c) => c);
      const rs = list.map(a => ({ a, r: result(a) }));
      const st = stats(rs.map(x => x.r.scores[t.scores[0].key]));
      const cnt = {}; rs.forEach(x => { const c = catOf(x.r.scores, x.r.category); cnt[c] = (cnt[c] || 0) + 1; });
      const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
      h += `<tr><td style="white-space:nowrap"><strong>${esc(t.name)}</strong></td><td class="num">${new Set(list.map(a => a.patientId)).size}</td><td>${esc(t.scores[0].label)}</td><td class="num">${fmtNum(st.mean, mdec(t.scores[0].decimals))} ± ${fmtNum(st.sd, mdec(t.scores[0].decimals))}</td><td>${top ? `${esc(top[0])} <span class="small">(${top[1]}, ${Math.round(top[1] / list.length * 100)}%)</span>` : '—'}</td></tr>`;
    } catch (e) { h += `<tr><td><strong>${esc(t.name)}</strong></td><td colspan="4" class="small">Riepilogo non disponibile</td></tr>`; }
  }
  h += `</tbody></table>`;
  for (const { t, list } of used) {
    try { h += sintBlock(t, list); } catch (e) { h += `<div class="block"><h2>${esc(t.name)}</h2><p class="small">Report non disponibile: ${esc(e.message)}</p></div>`; }
  }
  h += `<div class="foot">Report aggregato pseudonimizzato. Le categorie seguono i criteri riportati nei singoli moduli (vedi «Report test» per i riferimenti bibliografici). Media e DS calcolate sul campione indicato; n può essere inferiore al numero di pazienti se mancano dati.</div>`;
  doPrint(h, `Report_sintetico_${today()}`);
}

function openSintetico(group) {
  const tps = S.settings.timepoints.filter(tp => S.admins.some(a => a.timepoint === tp.id));
  openModal(`<h2 style="margin-top:0">Report sintetico di tutti i test</h2>
    <p class="muted" style="margin-top:0">Per ogni test: categorie diagnostiche con numero e percentuale di pazienti, e i dati chiave.</p>
    <label>Gruppo<br><select id="sGroup"><option value="">Tutti i gruppi</option>${groups().map(g => `<option ${g === group ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label><br><br>
    <label>Somministrazioni considerate<br><select id="sSamp">
      <option value="first">Prima somministrazione di ciascun paziente (consigliato)</option>
      ${tps.map(tp => `<option value="${esc(tp.id)}">Solo timepoint ${esc(tp.id)} · ${esc(tp.label)}</option>`).join('')}
      <option value="all">Tutte le somministrazioni</option></select></label>
    <div class="row" style="margin-top:14px"><div class="spacer"></div><button id="go">Stampa / salva PDF</button></div>`, root => {
    $('#go', root).onclick = () => { const g = $('#sGroup', root).value, s = $('#sSamp', root).value; closeModal(); printSintetico(g, s); };
  });
}
