/* ============================================================
   Archivio Esiti – applicazione
   ============================================================ */
'use strict';

const DEFAULT_TIMEPOINTS = [
  { id: 'T0', label: 'Baseline' },
  { id: 'T1', label: 'Fine trattamento' },
  { id: 'FU3', label: 'Follow-up 3 mesi' },
  { id: 'FU6', label: 'Follow-up 6 mesi' },
  { id: 'FU12', label: 'Follow-up 12 mesi' },
];

const S = { patients: [], admins: [], settings: { timepoints: DEFAULT_TIMEPOINTS, struttura: '', clinico: '' }, pending: [] };

/* ---------- Dati ---------- */
async function loadAll() {
  S.patients = await DB.all('patients');
  S.admins = await DB.all('admins');
  const st = await DB.get('settings', 'main');
  if (st) S.settings = { ...S.settings, ...st.value };
  S.patients.sort((a, b) => a.code.localeCompare(b.code, 'it', { numeric: true }));
}
const saveSettings = () => DB.put('settings', { key: 'main', value: S.settings });
const patientById = id => S.patients.find(p => p.id === id);
const patientByCode = code => S.patients.find(p => normCode(p.code) === normCode(code));
const tpIndex = id => { const i = S.settings.timepoints.findIndex(t => t.id === id); return i < 0 ? 999 : i; };
const tpLabel = id => { const t = S.settings.timepoints.find(t => t.id === id); return t ? `${t.id} · ${t.label}` : (id ? `${id} (rimosso)` : 'Non assegnato'); };
const tpShort = id => id || '—';

/* Il punteggio si ricalcola sempre dalle risposte grezze con il modulo corrente */
const resultCache = new Map();
function result(a) {
  const key = a.id + '|' + a.testId;
  if (resultCache.has(key)) return resultCache.get(key);
  const t = testById(a.testId);
  let r;
  try { r = t ? t.score(a.raw) : { scores: {}, category: 'Modulo test non installato', notes: [] }; }
  catch (e) { r = { scores: {}, category: 'Errore di scoring', notes: [e.message] }; }
  resultCache.set(key, r);
  return r;
}
const primary = (t, a) => result(a).scores[t.scores[0].key];
const sortAdmins = list => [...list].sort((x, y) => (tpIndex(x.timepoint) - tpIndex(y.timepoint)) || x.date.localeCompare(y.date));
const adminsOf = (pid, tid) => sortAdmins(S.admins.filter(a => a.patientId === pid && (!tid || a.testId === tid)));
function baselineDate(pid) {
  const d = S.admins.filter(a => a.patientId === pid).map(a => a.date).sort();
  return d[0] || null;
}
const daysBetween = (a, b) => Math.round((new Date(isoDay(b)) - new Date(isoDay(a))) / 86400000);

/* ---------- UI di base ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, ms);
}
function openModal(html, onMount) {
  $('#modal-body').innerHTML = html; $('#modal').hidden = false;
  if (onMount) onMount($('#modal-body'));
}
function closeModal() { $('#modal').hidden = true; $('#modal-body').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.classList.contains('modal-close')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
const tpOptions = (sel, allowEmpty = true) =>
  (allowEmpty ? `<option value="">Non assegnato</option>` : '') +
  S.settings.timepoints.map(t => `<option value="${esc(t.id)}" ${t.id === sel ? 'selected' : ''}>${esc(t.id)} · ${esc(t.label)}</option>`).join('');
function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const today = () => isoDay(new Date().toISOString());

/* ---------- Router ---------- */
const routes = {};
async function render() {
  const [route, ...args] = (location.hash.slice(1) || 'pazienti').split('/');
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.route === route || (route === 'paziente' && a.dataset.route === 'pazienti')));
  const fn = routes[route] || routes.pazienti;
  $('#view').innerHTML = '';
  await fn(...args.map(decodeURIComponent));
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);

/* ============================================================
   PAZIENTI
   ============================================================ */
routes.pazienti = () => {
  const v = $('#view');
  v.innerHTML = `
    <div class="row"><div><h1>Pazienti</h1><p class="sub">${S.patients.length} pazienti · ${S.admins.length} somministrazioni archiviate</p></div><div class="spacer"></div>
    <button id="addP">+ Nuovo paziente</button></div>
    <div class="row" style="margin-bottom:12px"><input id="q" type="search" placeholder="Cerca per codice, nome o gruppo" style="flex:1;min-width:200px">
    <select id="fg"><option value="">Tutti i gruppi</option>${groups().map(g => `<option>${esc(g)}</option>`).join('')}</select></div>
    <div id="plist"></div>`;
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase(), g = $('#fg').value;
    const list = S.patients.filter(p => (!g || p.gruppo === g) && (!q || [p.code, p.nome, p.gruppo].some(x => (x || '').toLowerCase().includes(q))));
    if (!S.patients.length) { $('#plist').innerHTML = `<div class="card empty">Nessun paziente in archivio.<br>Importa i file delle PWA dalla scheda <a href="#import">Importa</a>: i pazienti vengono creati automaticamente dal codice.</div>`; return; }
    if (!list.length) { $('#plist').innerHTML = `<div class="card empty">Nessun paziente corrisponde alla ricerca.</div>`; return; }
    $('#plist').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Codice</th><th>Nome</th><th>Gruppo</th><th>Somministrazioni</th><th>Ultima</th></tr></thead><tbody>
      ${list.map(p => {
        const ad = S.admins.filter(a => a.patientId === p.id);
        const last = ad.map(a => a.date).sort().pop();
        const per = TESTS.map(t => { const n = ad.filter(a => a.testId === t.id).length; return n ? `<span class="badge">${esc(t.name)} ×${n}</span>` : ''; }).join('');
        return `<tr class="click" data-id="${p.id}"><td><strong>${esc(p.code)}</strong></td><td>${esc(p.nome || '')}</td><td>${esc(p.gruppo || '')}</td><td>${per || '<span class="muted">—</span>'}</td><td>${fmtDate(last)}</td></tr>`;
      }).join('')}</tbody></table></div>`;
    $$('#plist tr.click').forEach(tr => tr.onclick = () => { location.hash = `paziente/${tr.dataset.id}`; });
  };
  $('#q').oninput = draw; $('#fg').onchange = draw; draw();
  $('#addP').onclick = () => editPatient(null);
};
const groups = () => [...new Set(S.patients.map(p => p.gruppo).filter(Boolean))].sort();

function editPatient(p) {
  const isNew = !p;
  p = p || { id: uid(), code: '', nome: '', sesso: '', annoNascita: '', gruppo: '', note: '', createdAt: new Date().toISOString() };
  openModal(`
    <h2 style="margin-top:0">${isNew ? 'Nuovo paziente' : 'Modifica dati paziente'}</h2>
    <form id="pf" class="grid2">
      <label class="f">Codice paziente *<input name="code" required value="${esc(p.code)}" placeholder="es. P001"></label>
      <label class="f">Nome e cognome (solo in app)<input name="nome" value="${esc(p.nome)}"></label>
      <label class="f">Sesso<select name="sesso"><option value=""></option>${['F', 'M', 'Altro'].map(s => `<option ${p.sesso === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="f">Anno di nascita<input name="annoNascita" type="number" min="1900" max="2100" value="${esc(p.annoNascita)}"></label>
      <label class="f">Gruppo / braccio di studio<input name="gruppo" list="glist" value="${esc(p.gruppo)}"><datalist id="glist">${groups().map(g => `<option>${esc(g)}</option>`).join('')}</datalist></label>
      <label class="f" style="grid-column:1/-1">Note<textarea name="note">${esc(p.note)}</textarea></label>
      <p class="muted" style="grid-column:1/-1;margin:0;font-size:.82rem">Il codice deve coincidere con quello inserito dal paziente nelle PWA. Il nome non viene mai incluso nel file Excel.</p>
      <div class="row" style="grid-column:1/-1"><div class="spacer"></div><button type="button" class="secondary" id="cancel">Annulla</button><button>Salva</button></div>
    </form>`, root => {
    $('#cancel', root).onclick = closeModal;
    $('#pf', root).onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.code = f.code.trim();
      const clash = patientByCode(f.code);
      if (clash && clash.id !== p.id) { alert(`Esiste già un paziente con codice ${clash.code}.`); return; }
      Object.assign(p, f, { annoNascita: f.annoNascita ? Number(f.annoNascita) : '' });
      await DB.put('patients', p); await loadAll(); closeModal();
      toast('Paziente salvato');
      location.hash = `paziente/${p.id}`; if (!isNew) render();
    };
  });
}

routes.paziente = id => {
  const p = patientById(id);
  if (!p) { location.hash = 'pazienti'; return; }
  const v = $('#view');
  const ad = adminsOf(p.id);
  v.innerHTML = `
    <p><a href="#pazienti">← Pazienti</a></p>
    <div class="row"><div><h1>${esc(p.code)}${p.nome ? ` <span class="muted" style="font-weight:400">· ${esc(p.nome)}</span>` : ''}</h1>
      <p class="sub">${[p.sesso, p.annoNascita && `nato/a nel ${p.annoNascita}`, p.gruppo && `gruppo ${p.gruppo}`].filter(Boolean).map(esc).join(' · ') || 'Dati anagrafici non compilati'}</p></div>
      <div class="spacer"></div>
      <button class="secondary" id="editP">Modifica dati</button>
      <button id="repP" ${ad.length ? '' : 'disabled'}>Report paziente</button></div>
    ${p.note ? `<div class="card"><strong>Note:</strong> ${esc(p.note)}</div>` : ''}
    <div id="ptests"></div>
    <div class="row" style="margin-top:24px"><div class="spacer"></div><button class="danger" id="delP">Elimina paziente</button></div>`;
  const used = TESTS.filter(t => ad.some(a => a.testId === t.id));
  $('#ptests').innerHTML = used.length ? used.map(t => {
    const list = adminsOf(p.id, t.id);
    return `<div class="card"><div class="row"><h2 style="margin:0">${esc(t.name)}</h2><span class="muted">${esc(t.fullName)}</span></div>
      ${list.length > 1 ? trendChart(t, list) : ''}
      <div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>Timepoint</th><th>Data</th><th class="num">${esc(t.scores[0].label)}</th><th>Interpretazione</th><th></th></tr></thead><tbody>
      ${list.map(a => `<tr class="click" data-a="${a.id}"><td>${esc(tpLabel(a.timepoint))}</td><td>${fmtDate(a.date)}</td><td class="num"><strong>${fmtNum(primary(t, a), t.scores[0].decimals)}</strong></td><td>${esc(result(a).category)}${result(a).notes.length ? ' <span class="badge warn">nota</span>' : ''}</td><td><button class="ghost small">Dettagli</button></td></tr>`).join('')}
      </tbody></table></div></div>`;
  }).join('') : `<div class="card empty">Nessuna somministrazione per questo paziente. Importa i file dalla scheda <a href="#import">Importa</a>.</div>`;
  $$('#ptests tr.click').forEach(tr => tr.onclick = () => adminDetail(tr.dataset.a));
  $('#editP').onclick = () => editPatient(p);
  $('#repP').onclick = () => printPatient(p);
  $('#delP').onclick = async () => {
    if (!confirm(`Eliminare il paziente ${p.code} e tutte le sue ${ad.length} somministrazioni? L'operazione non è reversibile.`)) return;
    for (const a of ad) await DB.del('admins', a.id);
    await DB.del('patients', p.id); await loadAll(); resultCache.clear();
    toast('Paziente eliminato'); location.hash = 'pazienti';
  };
};

function adminDetail(aid) {
  const a = S.admins.find(x => x.id === aid); if (!a) return;
  const t = testById(a.testId), r = result(a), p = patientById(a.patientId);
  openModal(`
    <h2 style="margin-top:0">${esc(t ? t.name : a.testId)} · ${esc(p.code)}</h2>
    <form id="af" class="grid2">
      <label class="f">Timepoint<select name="timepoint">${tpOptions(a.timepoint)}</select></label>
      <label class="f">Data di compilazione<input type="date" name="day" value="${isoDay(a.date)}" required></label>
      <label class="f">Paziente<select name="patientId">${S.patients.map(x => `<option value="${x.id}" ${x.id === a.patientId ? 'selected' : ''}>${esc(x.code)}${x.nome ? ' · ' + esc(x.nome) : ''}</option>`).join('')}</select></label>
      <label class="f" style="grid-column:1/-1">Note del clinico<textarea name="noteClinico">${esc(a.noteClinico || '')}</textarea></label>
      <div class="row" style="grid-column:1/-1"><button type="button" class="danger" id="delA">Elimina</button><div class="spacer"></div><button>Salva modifiche</button></div>
    </form>
    <h3>Punteggi</h3>
    <dl class="kv">${t ? t.scores.map(s => `<dt>${esc(s.label)}</dt><dd><strong>${fmtNum(r.scores[s.key], s.decimals)}</strong></dd>`).join('') : ''}<dt>Interpretazione</dt><dd>${esc(r.category)}</dd></dl>
    ${r.notes.length ? `<p class="badge warn" style="white-space:normal">${r.notes.map(esc).join('<br>')}</p>` : ''}
    <h3>Risposte</h3>
    <div class="table-wrap"><table><tbody>${t ? t.items.map(i => `<tr><td>${esc(i.label)}</td><td class="num">${esc(a.raw[i.key] ?? '—')}</td></tr>`).join('') : ''}</tbody></table></div>
    <p class="muted" style="font-size:.8rem">Codice inserito dal paziente: ${esc(a.sourceCode)} · ID record: ${esc(a.sourceId)} · File: ${esc(a.fileName || '')} · Importato il ${fmtDate(a.importedAt)}</p>
    ${t ? `<p class="muted" style="font-size:.8rem">${esc(t.reference)}</p>` : ''}`, root => {
    $('#af', root).onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const keepTime = a.date.includes('T') ? new Date(a.date) : null;
      const [y, m, d] = f.day.split('-').map(Number);
      const nd = keepTime ? new Date(y, m - 1, d, keepTime.getHours(), keepTime.getMinutes()) : new Date(y, m - 1, d, 12);
      Object.assign(a, { timepoint: f.timepoint, date: nd.toISOString(), patientId: f.patientId, noteClinico: f.noteClinico });
      await DB.put('admins', a); await loadAll(); closeModal(); toast('Somministrazione aggiornata'); render();
    };
    $('#delA', root).onclick = async () => {
      if (!confirm('Eliminare questa somministrazione?')) return;
      await DB.del('admins', a.id); await loadAll(); resultCache.clear(); closeModal(); toast('Somministrazione eliminata'); render();
    };
  });
}

/* ---------- Grafico andamento (SVG) ---------- */
function trendChart(t, list, opts = {}) {
  const W = opts.w || 560, H = opts.h || 190, L = 38, R = 36, T = 12, B = 34;
  const [mn, mx] = t.range || [0, Math.max(...list.map(a => primary(t, a) || 0), 1)];
  const y = v => T + (H - T - B) * (1 - (v - mn) / (mx - mn || 1));
  const n = list.length;
  const x = i => n === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (n - 1);
  let g = '';
  // fasce o soglia
  if (t.bands) {
    let lo = mn; const shades = ['#e4f1e8', '#f6f1dc', '#fbe7d2', '#f7dcd8'];
    t.bands.forEach((b, i) => { g += `<rect x="${L}" y="${y(b.max)}" width="${W - L - R}" height="${y(lo) - y(b.max)}" fill="${shades[i % 4]}"/>`; lo = b.max; });
  }
  if (t.threshold !== undefined) g += `<line x1="${L}" x2="${W - R}" y1="${y(t.threshold)}" y2="${y(t.threshold)}" stroke="#b5641c" stroke-dasharray="4 3"/><text x="${L + 4}" y="${y(t.threshold) - 4}" text-anchor="start" font-size="10" fill="#b5641c">soglia ${fmtNum(t.threshold, Number.isInteger(t.threshold) ? 0 : 1)}</text>`;
  // assi
  const ticks = 5;
  for (let i = 0; i <= ticks; i++) {
    const v = mn + (mx - mn) * i / ticks;
    g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#000" stroke-opacity=".07"/><text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end" font-size="10" fill="#5d6b71">${fmtNum(v, Number.isInteger(v) ? 0 : 1)}</text>`;
  }
  const pts = list.map((a, i) => [x(i), y(primary(t, a)), a]).filter(p => typeof primary(t, p[2]) === 'number');
  g += `<polyline fill="none" stroke="#1f4e5f" stroke-width="2" points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/>`;
  pts.forEach(([px, py, a], i) => {
    g += `<circle cx="${px}" cy="${py}" r="4" fill="#1f4e5f"/><text x="${px}" y="${py - 8}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#1d2a30">${fmtNum(primary(t, a), t.scores[0].decimals)}</text>`;
    g += `<text x="${px}" y="${H - B + 15}" text-anchor="middle" font-size="10" fill="#1d2a30">${esc(tpShort(a.timepoint))}</text><text x="${px}" y="${H - B + 27}" text-anchor="middle" font-size="9" fill="#5d6b71">${fmtDate(a.date)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento ${esc(t.name)}">${g}</svg>`;
}

/* ============================================================
   IMPORTAZIONE
   ============================================================ */
routes.import = () => {
  const v = $('#view');
  v.innerHTML = `
    <h1>Importa esiti</h1>
    <p class="sub">Carica i file JSON esportati dai pazienti con le PWA (${TESTS.map(t => esc(t.name)).join(', ')}). Puoi selezionarne più di uno insieme.</p>
    <label class="drop" id="drop"><input type="file" id="files" accept=".json,application/json" multiple hidden>
      <strong>Trascina qui i file o tocca per sceglierli</strong><span class="muted">Il punteggio viene calcolato qui, dalle risposte grezze.</span></label>
    <div id="pend" style="margin-top:16px"></div>`;
  const drop = $('#drop');
  $('#files').onchange = e => { const fl = [...e.target.files]; e.target.value = ''; readFiles(fl); };
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => readFiles(e.dataTransfer.files));
  drawPending();
};

async function readFiles(files) {
  for (const f of files) {
    let data;
    try { data = JSON.parse(await f.text()); }
    catch { S.pending.push({ key: uid(), fileName: f.name, error: 'File non leggibile (JSON non valido)' }); continue; }
    if (data && data.app === 'archivio-esiti') {
      // backup/raccolta nel formato dell'archivio: ripristino diretto (pazienti, somministrazioni, timepoint)
      try {
        toast('Ripristino in corso…', 60000);
        const r = await restoreBackup(data);
        toast(`Ripristino completato: ${r.p} pazienti e ${r.a} somministrazioni aggiunti`, 6000);
        alert(`File «${f.name}»: ${r.p} pazienti e ${r.a} somministrazioni aggiunti${r.p || r.a ? '.' : ' (erano già tutti presenti).'}`);
        location.hash = '#pazienti'; render();
      } catch (err) { S.pending.push({ key: uid(), fileName: f.name, error: 'Ripristino non riuscito: ' + err.message }); }
      continue;
    }
    // file senza «tipo» (es. diario del sonno paziente, convertitore): un modulo può riconoscerli e adattarli
    if (data && !data.tipo) { const ad = TESTS.find(x => x.adapt && x.adapt(data)); if (ad) data = ad.adapt(data); }
    const t = testByFileType(data && data.tipo);
    if (!t) { S.pending.push({ key: uid(), fileName: f.name, error: `Tipo di file non riconosciuto${data && data.tipo ? ` («${data.tipo}»)` : ''}: nessun modulo test installato` }); continue; }
    const records = Array.isArray(data.records) ? data.records : data.record ? [data.record] : [];
    if (!records.length) { S.pending.push({ key: uid(), fileName: f.name, error: 'Nessun record nel file' }); continue; }
    if (!t.versions.includes(data.versione)) {
      S.pending.push({ key: uid(), fileName: f.name, error: `${t.name}: versione del file ${data.versione} non supportata (supportate: ${t.versions.join(', ')})` }); continue;
    }
    for (const rec of records) addPending(t, rec, f.name, data.versione);
  }
  drawPending();
}

function addPending(t, rec, fileName, versione) {
  const item = { key: uid(), fileName, testId: t.id, sourceId: rec.id || null, sourceCode: String(rec.code ?? '').trim(), date: rec.completedAt, fileVersion: versione };
  try {
    if (!rec.completedAt || isNaN(new Date(rec.completedAt))) throw new Error('Data di compilazione mancante');
    item.raw = t.parse(rec);
    item.res = t.score(item.raw);
  } catch (e) { item.error = e.message; S.pending.push(item); return; }
  if (item.sourceId && (S.admins.some(a => a.sourceId === item.sourceId && a.testId === t.id) || S.pending.some(p => p.sourceId === item.sourceId && p.testId === t.id))) {
    item.duplicate = true;
  }
  const p = patientByCode(item.sourceCode);
  item.patientId = p ? p.id : '__new';
  item.newCode = item.sourceCode;
  item.timepoint = suggestTp(item);
  item.include = !item.duplicate && !!item.sourceCode;
  S.pending.push(item);
}

function suggestTp(item) {
  const usedTp = new Set();
  if (item.patientId !== '__new') S.admins.filter(a => a.patientId === item.patientId && a.testId === item.testId).forEach(a => usedTp.add(a.timepoint));
  S.pending.filter(p => p !== item && !p.error && p.testId === item.testId && normCode(p.sourceCode) === normCode(item.sourceCode) && p.timepoint && p.date < item.date).forEach(p => usedTp.add(p.timepoint));
  const free = S.settings.timepoints.find(t => !usedTp.has(t.id));
  return free ? free.id : '';
}

function drawPending() {
  const box = $('#pend'); if (!box) return;
  if (!S.pending.length) { box.innerHTML = ''; return; }
  S.pending.sort((a, b) => (a.error ? 1 : 0) - (b.error ? 1 : 0) || (a.sourceCode || '').localeCompare(b.sourceCode || '') || (a.date || '').localeCompare(b.date || ''));
  const ok = S.pending.filter(p => !p.error);
  box.innerHTML = `
    <h2>Da importare <span class="muted" style="font-weight:400">(${ok.length} validi${S.pending.length - ok.length ? `, ${S.pending.length - ok.length} con errori` : ''})</span></h2>
    <div class="table-wrap"><table><thead><tr><th></th><th>Test</th><th>Codice file</th><th>Paziente in archivio</th><th>Data</th><th>Timepoint</th><th class="num">Punteggio</th><th>Stato</th></tr></thead><tbody>
    ${S.pending.map(p => {
      if (p.error) return `<tr><td></td><td>${esc(p.testId ? testById(p.testId).name : '')}</td><td colspan="5" class="muted">${esc(p.fileName)}</td><td><span class="badge err" style="white-space:normal">${esc(p.error)}</span></td></tr>`;
      const t = testById(p.testId);
      return `<tr data-k="${p.key}">
        <td><input type="checkbox" class="inc" ${p.include ? 'checked' : ''} aria-label="Includi"></td>
        <td><strong>${esc(t.name)}</strong></td>
        <td>${esc(p.sourceCode) || '<span class="badge err">vuoto</span>'}</td>
        <td><select class="pat"><option value="__new" ${p.patientId === '__new' ? 'selected' : ''}>+ Nuovo: ${esc(p.sourceCode || '(codice)')}</option>${S.patients.map(x => `<option value="${x.id}" ${x.id === p.patientId ? 'selected' : ''}>${esc(x.code)}${x.nome ? ' · ' + esc(x.nome) : ''}</option>`).join('')}</select></td>
        <td>${fmtDate(p.date)}</td>
        <td><select class="tp">${tpOptions(p.timepoint)}</select></td>
        <td class="num"><strong>${fmtNum(p.res.scores[t.scores[0].key], t.scores[0].decimals)}</strong></td>
        <td>${p.duplicate ? '<span class="badge warn">già importato</span>' : p.patientId === '__new' ? '<span class="badge">nuovo paziente</span>' : '<span class="badge ok">pronto</span>'}${p.res.notes.length ? ' <span class="badge warn" title="' + esc(p.res.notes.join('; ')) + '">nota</span>' : ''}</td></tr>`;
    }).join('')}</tbody></table></div>
    <div class="row" style="margin-top:12px"><button class="secondary" id="clearP">Svuota elenco</button><div class="spacer"></div><button id="doImport">Importa selezionati</button></div>`;
  $$('#pend tr[data-k]').forEach(tr => {
    const p = S.pending.find(x => x.key === tr.dataset.k);
    $('.inc', tr).onchange = e => { p.include = e.target.checked; };
    $('.tp', tr).onchange = e => { p.timepoint = e.target.value; };
    $('.pat', tr).onchange = e => { p.patientId = e.target.value; p.timepoint = suggestTp(p); drawPending(); };
  });
  $('#clearP').onclick = () => { S.pending = []; drawPending(); };
  $('#doImport').onclick = commitImport;
}

async function commitImport() {
  const sel = S.pending.filter(p => !p.error && p.include);
  if (!sel.length) { toast('Nessuna riga selezionata'); return; }
  if (sel.some(p => p.patientId === '__new' && !p.sourceCode)) { alert('Alcune righe non hanno un codice paziente: assegnale a un paziente esistente o deselezionale.'); return; }
  const newPatients = [], admins = [];
  for (const p of sel) {
    let pid = p.patientId;
    if (pid === '__new') {
      const existing = patientByCode(p.sourceCode) || newPatients.find(n => normCode(n.code) === normCode(p.sourceCode));
      if (existing) pid = existing.id;
      else { const np = { id: uid(), code: p.sourceCode, nome: '', sesso: '', annoNascita: '', gruppo: '', note: '', createdAt: new Date().toISOString() }; newPatients.push(np); pid = np.id; }
    }
    admins.push({ id: uid(), patientId: pid, testId: p.testId, sourceId: p.sourceId, sourceCode: p.sourceCode, date: p.date, timepoint: p.timepoint, raw: p.raw, fileName: p.fileName, fileVersion: p.fileVersion, importedAt: new Date().toISOString(), noteClinico: '' });
  }
  if (newPatients.length) await DB.putMany('patients', newPatients);
  await DB.putMany('admins', admins);
  S.pending = S.pending.filter(p => !sel.includes(p));
  await loadAll();
  toast(`Importate ${admins.length} somministrazioni${newPatients.length ? `, creati ${newPatients.length} pazienti` : ''}`);
  drawPending();
}

/* ============================================================
   VISTA PER TEST
   ============================================================ */
routes.test = id => {
  const v = $('#view');
  const t = testById(id) || TESTS[0];
  v.innerHTML = `
    <div class="row"><h1>Esiti per test</h1><div class="spacer"></div>
    <select id="tsel">${TESTS.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
    <select id="gsel"><option value="">Tutti i gruppi</option>${groups().map(g => `<option>${esc(g)}</option>`).join('')}</select>
    <button id="repT">Report test</button>
    <button id="repAll" class="secondary" title="Categorie diagnostiche e dati chiave di tutti i test">Report sintetico</button></div>
    <p class="sub">${esc(t.fullName)}</p>
    <div id="tbody"></div>`;
  $('#tsel').onchange = e => { location.hash = `test/${e.target.value}`; };
  const draw = () => {
    const g = $('#gsel').value;
    $('#tbody').innerHTML = testTables(t, g, false);
    $$('#tbody tr.click').forEach(tr => tr.onclick = () => { location.hash = `paziente/${tr.dataset.p}`; });
  };
  $('#gsel').onchange = draw; draw();
  $('#repT').onclick = () => printTest(t, $('#gsel').value);
  $('#repAll').onclick = () => openSintetico($('#gsel').value);
};

function testData(t, group) {
  const pats = S.patients.filter(p => !group || p.gruppo === group);
  const ids = new Set(pats.map(p => p.id));
  const ad = S.admins.filter(a => a.testId === t.id && ids.has(a.patientId));
  const tps = S.settings.timepoints.filter(tp => ad.some(a => a.timepoint === tp.id));
  const unassigned = ad.filter(a => !a.timepoint || tpIndex(a.timepoint) === 999);
  return { pats: pats.filter(p => ad.some(a => a.patientId === p.id)), ad, tps, unassigned };
}

function testTables(t, group, forPrint) {
  const { pats, ad, tps, unassigned } = testData(t, group);
  if (!ad.length) return `<div class="card empty">Nessuna somministrazione di ${esc(t.name)}${group ? ` nel gruppo ${esc(group)}` : ''}.</div>`;
  const cell = (p, tp) => {
    const list = ad.filter(a => a.patientId === p.id && a.timepoint === tp.id).sort((a, b) => a.date.localeCompare(b.date));
    if (!list.length) return '<td class="num muted">—</td>';
    const a = list[list.length - 1];
    return `<td class="num">${fmtNum(primary(t, a), t.scores[0].decimals)}${list.length > 1 ? ' <span class="badge warn" title="più somministrazioni: mostrata la più recente">×' + list.length + '</span>' : ''}</td>`;
  };
  let h = `<h2>${esc(t.scores[0].label)} per paziente e timepoint</h2>
  <div class="table-wrap"><table><thead><tr><th>Paziente</th><th>Gruppo</th>${tps.map(tp => `<th class="num">${esc(tp.id)}</th>`).join('')}${unassigned.length ? '<th class="num">Non ass.</th>' : ''}</tr></thead><tbody>
  ${pats.map(p => `<tr class="${forPrint ? '' : 'click'}" data-p="${p.id}"><td><strong>${esc(p.code)}</strong></td><td>${esc(p.gruppo || '')}</td>${tps.map(tp => cell(p, tp)).join('')}${unassigned.length ? `<td class="num">${unassigned.filter(a => a.patientId === p.id).map(a => fmtNum(primary(t, a), t.scores[0].decimals)).join(', ') || '<span class="muted">—</span>'}</td>` : ''}</tr>`).join('')}
  </tbody></table></div>`;
  // Statistiche descrittive per timepoint
  h += `<h2>Statistiche descrittive per timepoint</h2>`;
  const cols = [...tps.map(tp => ({ id: tp.id, label: tp.id, list: ad.filter(a => a.timepoint === tp.id) }))];
  if (unassigned.length) cols.push({ id: '', label: 'Non ass.', list: unassigned });
  h += `<div class="table-wrap"><table><thead><tr><th>Punteggio</th><th>Stat.</th>${cols.map(c => `<th class="num">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>`;
  for (const s of t.scores) {
    const st = cols.map(c => stats(c.list.map(a => result(a).scores[s.key])));
    const rows = [['n', x => fmtNum(x.n)], ['Media', x => fmtNum(x.mean, s.decimals + 1)], ['DS', x => fmtNum(x.sd, s.decimals + 1)], ['Mediana', x => fmtNum(x.median, s.decimals)], ['Min–Max', x => x.n ? `${fmtNum(x.min, s.decimals)}–${fmtNum(x.max, s.decimals)}` : '—']];
    rows.forEach(([lab, f], i) => {
      h += `<tr>${i === 0 ? `<td rowspan="${rows.length}"><strong>${esc(s.label)}</strong></td>` : ''}<td class="muted">${lab}</td>${st.map(x => `<td class="num">${f(x)}</td>`).join('')}</tr>`;
    });
  }
  h += `</tbody></table></div>`;
  // Distribuzione categorie
  const seen = [...new Set(ad.map(a => result(a).category))];
  const order = t.bands ? t.bands.map(b => b.label) : [];
  const cats = [...order.filter(c => seen.includes(c)), ...seen.filter(c => !order.includes(c)).sort()];
  h += `<h2>Distribuzione per categoria interpretativa</h2><div class="table-wrap"><table><thead><tr><th>Categoria</th>${cols.map(c => `<th class="num">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>
  ${cats.map(cat => `<tr><td>${esc(cat)}</td>${cols.map(c => { const n = c.list.filter(a => result(a).category === cat).length; return `<td class="num">${n} <span class="muted">(${c.list.length ? Math.round(n / c.list.length * 100) : 0}%)</span></td>`; }).join('')}</tr>`).join('')}
  </tbody></table></div>`;
  // Grafico media per timepoint
  if (tps.length > 1) h += `<h2>Andamento della media</h2>${meanChart(t, tps.map(tp => ({ tp, st: stats(ad.filter(a => a.timepoint === tp.id).map(a => primary(t, a))) })))}`;
  h += `<p class="muted" style="font-size:.82rem;margin-top:14px">${esc(t.reference)}</p>`;
  return h;
}

function meanChart(t, pts) {
  const W = 560, H = 200, L = 38, R = 40, T = 14, B = 30;
  const [mn, mx] = t.range;
  const y = v => T + (H - T - B) * (1 - (v - mn) / (mx - mn));
  const x = i => pts.length === 1 ? W / 2 : L + (W - L - R) * i / (pts.length - 1);
  let g = '';
  for (let i = 0; i <= 5; i++) { const v = mn + (mx - mn) * i / 5; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#000" stroke-opacity=".07"/><text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end" font-size="10" fill="#5d6b71">${fmtNum(v, Number.isInteger(v) ? 0 : 1)}</text>`; }
  if (t.threshold !== undefined) g += `<line x1="${L}" x2="${W - R}" y1="${y(t.threshold)}" y2="${y(t.threshold)}" stroke="#b5641c" stroke-dasharray="4 3"/>`;
  const valid = pts.map((p, i) => ({ ...p, i })).filter(p => p.st.n);
  valid.forEach(p => { if (p.st.sd) g += `<line x1="${x(p.i)}" x2="${x(p.i)}" y1="${y(Math.min(mx, p.st.mean + p.st.sd))}" y2="${y(Math.max(mn, p.st.mean - p.st.sd))}" stroke="#1f4e5f" stroke-opacity=".4" stroke-width="2"/>`; });
  g += `<polyline fill="none" stroke="#1f4e5f" stroke-width="2" points="${valid.map(p => x(p.i) + ',' + y(p.st.mean)).join(' ')}"/>`;
  pts.forEach((p, i) => {
    g += `<text x="${x(i)}" y="${H - B + 16}" text-anchor="middle" font-size="10" fill="#1d2a30">${esc(p.tp.id)} (n=${p.st.n})</text>`;
    if (p.st.n) g += `<circle cx="${x(i)}" cy="${y(p.st.mean)}" r="4" fill="#1f4e5f"/><text x="${x(i) + 7}" y="${y(p.st.mean) - 6}" font-size="10.5" font-weight="600">${fmtNum(p.st.mean, t.scores[0].decimals + 1)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Media per timepoint">${g}</svg><p class="muted" style="font-size:.8rem;margin:2px 0 0">Punti: media · barre: ±1 DS</p>`;
}

/* ============================================================
   REPORT STAMPABILI
   ============================================================ */
function reportHead(title, subtitle) {
  const st = S.settings;
  return `<div class="head"><div><h1>${esc(title)}</h1><div>${subtitle}</div></div><div class="meta">${st.struttura ? esc(st.struttura) + '<br>' : ''}${st.clinico ? esc(st.clinico) + '<br>' : ''}Generato il ${fmtDate(new Date().toISOString())}</div></div>`;
}
function doPrint(html, title) {
  $('#print-area').innerHTML = `<div class="rep">${html}</div>`;
  const old = document.title; document.title = title;
  setTimeout(() => { window.print(); document.title = old; }, 50);
}

function printPatient(p) {
  openModal(`<h2 style="margin-top:0">Report paziente ${esc(p.code)}</h2>
    <label class="check"><input type="checkbox" id="rName" ${p.nome ? '' : 'disabled'}> Includi nome e cognome</label><br>
    <label class="check"><input type="checkbox" id="rItems"> Includi le risposte ai singoli item</label>
    <div class="row" style="margin-top:14px"><div class="spacer"></div><button id="go">Stampa / salva PDF</button></div>`, root => {
    $('#go', root).onclick = () => {
      const withName = $('#rName', root).checked, withItems = $('#rItems', root).checked;
      closeModal();
      const ad = adminsOf(p.id);
      const used = TESTS.filter(t => ad.some(a => a.testId === t.id));
      const base = baselineDate(p.id);
      let h = reportHead(`Report paziente · ${p.code}`, [withName && p.nome, p.sesso, p.annoNascita && `anno di nascita ${p.annoNascita}`, p.gruppo && `gruppo ${p.gruppo}`].filter(Boolean).map(esc).join(' · '));
      // riepilogo
      h += `<h2>Riepilogo</h2><table><thead><tr><th>Test</th>${S.settings.timepoints.filter(tp => ad.some(a => a.timepoint === tp.id)).map(tp => `<th class="num">${esc(tp.id)}</th>`).join('')}</tr></thead><tbody>
        ${used.map(t => `<tr><td><strong>${esc(t.name)}</strong> <span class="small">${esc(t.scores[0].label)}</span></td>${S.settings.timepoints.filter(tp => ad.some(a => a.timepoint === tp.id)).map(tp => { const l = ad.filter(a => a.testId === t.id && a.timepoint === tp.id); return `<td class="num">${l.length ? l.map(a => fmtNum(primary(t, a), t.scores[0].decimals)).join(' / ') : '—'}</td>`; }).join('')}</tr>`).join('')}
        </tbody></table>
        <p class="small">Prima somministrazione: ${fmtDate(base)} · Somministrazioni totali: ${ad.length}${ad.some(a => !a.timepoint) ? ' · Alcune somministrazioni non hanno timepoint assegnato (vedi dettaglio)' : ''}</p>`;
      for (const t of used) {
        const list = adminsOf(p.id, t.id);
        h += `<h2>${esc(t.name)} · ${esc(t.fullName)}</h2>`;
        if (list.length > 1) h += `<div class="block">${trendChart(t, list)}</div>`;
        const colHead = `<th>Punteggio</th>${list.map(a => `<th class="num">${esc(tpShort(a.timepoint))}<br>${fmtDate(a.date)}<br><span class="small">giorno ${daysBetween(base, a.date)}</span></th>`).join('')}`;
        h += `<table><thead><tr>${colHead}</tr></thead><tbody>
          ${t.scores.map((s, si) => `<tr><td>${si === 0 ? `<strong>${esc(s.label)}</strong>` : esc(s.label)}</td>${list.map(a => `<td class="num">${si === 0 ? '<strong>' : ''}${fmtNum(result(a).scores[s.key], s.decimals)}${si === 0 ? '</strong>' : ''}</td>`).join('')}</tr>`).join('')}
          </tbody></table>
          <table style="margin-top:6px"><tbody>${list.map(a => { const r = result(a); return `<tr><td style="width:28%">${esc(tpLabel(a.timepoint))} · ${fmtDate(a.date)}</td><td>${esc(r.category)}${r.notes.length ? `<br><span class="small">${r.notes.map(esc).join('; ')}</span>` : ''}${a.noteClinico ? `<br><span class="small">Nota: ${esc(a.noteClinico)}</span>` : ''}</td></tr>`; }).join('')}</tbody></table>`;
        if (withItems) {
          h += `<h3>Risposte ai singoli item</h3><table><thead><tr><th>Item</th>${list.map(a => `<th class="num">${esc(tpShort(a.timepoint))}<br>${fmtDate(a.date)}</th>`).join('')}</tr></thead><tbody>
            ${t.items.map(i => `<tr><td>${esc(i.label)}</td>${list.map(a => `<td class="num">${esc(a.raw[i.key] ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        }
        h += `<p class="small">${esc(t.reference)}</p>`;
      }
      h += `<div class="foot">Documento a uso clinico. Punteggi calcolati dall'Archivio Esiti a partire dalle risposte compilate dal paziente.</div>`;
      doPrint(h, `Report_${p.code}_${today()}`);
    };
  });
}

function printTest(t, group) {
  const { ad, pats } = testData(t, group);
  if (!ad.length) { toast('Nessun dato da stampare'); return; }
  let h = reportHead(`Report ${t.name}`, `${esc(t.fullName)}${group ? ` · gruppo ${esc(group)}` : ''} · ${pats.length} pazienti · ${ad.length} somministrazioni`);
  h += testTables(t, group, true);
  h += `<div class="foot">Report aggregato pseudonimizzato (solo codici paziente).</div>`;
  doPrint(h, `Report_${t.name}_${today()}`);
}

/* ============================================================
   ESPORTAZIONE EXCEL
   ============================================================ */
routes.export = () => {
  const v = $('#view');
  v.innerHTML = `
    <h1>Esporta in Excel</h1>
    <p class="sub">File .xlsx pseudonimizzato (solo codici paziente, mai i nomi), pronto per SPSS, R, Jamovi o Excel.</p>
    <div class="card">
      <h3 style="margin-top:0">Test da includere</h3>
      ${TESTS.map(t => `<label class="check"><input type="checkbox" class="xt" value="${t.id}" checked> ${esc(t.name)} <span class="muted">(${S.admins.filter(a => a.testId === t.id).length})</span></label>`).join('')}
      <h3>Opzioni</h3>
      <label class="check"><input type="checkbox" id="xItems" checked> Includi le risposte ai singoli item</label><br>
      <label class="f" style="max-width:320px;margin-top:8px">Gruppo<select id="xGroup"><option value="">Tutti i gruppi</option>${groups().map(g => `<option>${esc(g)}</option>`).join('')}</select></label>
      <div class="row" style="margin-top:14px"><div class="spacer"></div><button id="xGo" ${S.admins.length ? '' : 'disabled'}>Scarica file Excel</button></div>
    </div>
    <div class="card"><h3 style="margin-top:0">Contenuto del file</h3>
      <dl class="kv">
        <dt>Legenda</dt><dd>Descrizione di tutte le variabili, timepoint e criteri di scoring.</dd>
        <dt>Pazienti</dt><dd>Codice, sesso, anno di nascita, gruppo.</dd>
        <dt>Long</dt><dd>Una riga per somministrazione: codice, test, timepoint, data, giorni dalla prima somministrazione, punteggi, categoria. Adatto a modelli misti e analisi per misure ripetute.</dd>
        <dt>Wide</dt><dd>Una riga per paziente; una colonna per ogni test × timepoint × punteggio (es. ISI_T0_totale). Adatto ad ANOVA per misure ripetute e t-test appaiati.</dd>
        <dt>Un foglio per test</dt><dd>Risposte item per item e punteggi calcolati.</dd>
      </dl></div>`;
  $('#xGo').onclick = () => {
    const tids = $$('.xt').filter(c => c.checked).map(c => c.value);
    if (!tids.length) { toast('Seleziona almeno un test'); return; }
    exportExcel(tids, $('#xItems').checked, $('#xGroup').value);
  };
};

function exportExcel(tids, withItems, group) {
  const tests = tids.map(testById);
  const pats = S.patients.filter(p => !group || p.gruppo === group);
  const pid = new Set(pats.map(p => p.id));
  const ad = sortAdmins(S.admins.filter(a => tids.includes(a.testId) && pid.has(a.patientId)));
  const P = id => patientById(id);
  const ord = id => (tpIndex(id) === 999 ? '' : tpIndex(id));
  const varName = s => s.key;
  const itemVar = (t, i) => `${t.id}_${i.key}`;
  const wb = XLSX.utils.book_new();

  // Legenda
  const leg = [['Archivio Esiti – esportazione del ' + fmtDate(new Date().toISOString())], [group ? `Gruppo: ${group}` : 'Tutti i gruppi'], [],
    ['Foglio', 'Variabile', 'Descrizione']];
  leg.push(['Long/Wide', 'codice', 'Codice pseudonimo del paziente'], ['Long', 'test', 'Questionario'], ['Long', 'timepoint', 'Codice del timepoint (vuoto = non assegnato)'], ['Long', 'tp_ordine', 'Posizione del timepoint nel protocollo (0 = primo)'], ['Long', 'data', 'Data di compilazione'], ['Long', 'giorni_da_inizio', 'Giorni trascorsi dalla prima somministrazione del paziente (qualsiasi test)'], ['Long', 'categoria', 'Categoria interpretativa'], ['Long', 'n_stesso_tp', 'Numero di somministrazioni dello stesso test allo stesso timepoint per il paziente (>1 = da verificare)']);
  for (const t of tests) {
    t.scores.forEach(s => leg.push([t.name, `${t.id}_${s.key}`, s.label]));
    if (withItems) t.items.forEach(i => leg.push([t.name, itemVar(t, i), i.label]));
    leg.push([t.name, 'scoring', t.reference]);
  }
  leg.push([], ['Timepoint', 'Codice', 'Descrizione']);
  S.settings.timepoints.forEach((tp, i) => leg.push(['', tp.id, `${tp.label} (ordine ${i})`]));
  leg.push([], ['Wide', '<test>_<timepoint>_<punteggio>', 'Es. isi_T0_totale. Se un paziente ha più somministrazioni dello stesso test allo stesso timepoint si usa la più recente. Le somministrazioni senza timepoint compaiono solo in Long.']);
  const wsL = XLSX.utils.aoa_to_sheet(leg); wsL['!cols'] = [{ wch: 14 }, { wch: 28 }, { wch: 110 }];
  XLSX.utils.book_append_sheet(wb, wsL, 'Legenda');

  // Pazienti
  const wsP = XLSX.utils.json_to_sheet(pats.map(p => ({ codice: p.code, sesso: p.sesso || '', anno_nascita: p.annoNascita || '', gruppo: p.gruppo || '', n_somministrazioni: ad.filter(a => a.patientId === p.id).length })));
  XLSX.utils.book_append_sheet(wb, wsP, 'Pazienti');

  // Long
  const sameTp = a => ad.filter(b => b.patientId === a.patientId && b.testId === a.testId && b.timepoint && b.timepoint === a.timepoint).length || 1;
  const longRows = ad.map(a => {
    const t = testById(a.testId), r = result(a), p = P(a.patientId);
    const row = { codice: p.code, gruppo: p.gruppo || '', test: t.name, timepoint: a.timepoint || '', tp_ordine: ord(a.timepoint), data: localDate(a.date), giorni_da_inizio: daysBetween(baselineDate(p.id), a.date) };
    // colonne punteggio comuni a tutti i test selezionati, con prefisso test
    for (const tt of tests) for (const s of tt.scores) row[`${tt.id}_${varName(s)}`] = tt.id === t.id ? roundTo(r.scores[s.key], s.decimals + 2) : null;
    row.categoria = r.category; row.n_stesso_tp = sameTp(a);
    return row;
  });
  const wsLong = XLSX.utils.json_to_sheet(longRows, { cellDates: true, dateNF: 'dd/mm/yyyy' });
  XLSX.utils.book_append_sheet(wb, wsLong, 'Long');

  // Wide
  const wideRows = pats.filter(p => ad.some(a => a.patientId === p.id)).map(p => {
    const row = { codice: p.code, gruppo: p.gruppo || '', sesso: p.sesso || '', anno_nascita: p.annoNascita || '' };
    for (const t of tests) for (const tp of S.settings.timepoints) {
      const list = ad.filter(a => a.patientId === p.id && a.testId === t.id && a.timepoint === tp.id);
      const a = list[list.length - 1];
      row[`${t.id}_${tp.id}_data`] = a ? localDate(a.date) : null;
      for (const s of t.scores) row[`${t.id}_${tp.id}_${s.key}`] = a ? roundTo(result(a).scores[s.key], s.decimals + 2) : null;
    }
    return row;
  });
  // rimuove colonne completamente vuote (timepoint mai usati)
  const keep = wideRows.length ? Object.keys(wideRows[0]).filter((k, i) => i < 4 || wideRows.some(r => r[k] !== null && r[k] !== '')) : [];
  const wsW = XLSX.utils.json_to_sheet(wideRows.map(r => Object.fromEntries(keep.map(k => [k, r[k]]))), { header: keep, cellDates: true, dateNF: 'dd/mm/yyyy' });
  XLSX.utils.book_append_sheet(wb, wsW, 'Wide');

  // Un foglio per test
  for (const t of tests) {
    const rows = ad.filter(a => a.testId === t.id).map(a => {
      const p = P(a.patientId), r = result(a);
      const row = { codice: p.code, gruppo: p.gruppo || '', timepoint: a.timepoint || '', tp_ordine: ord(a.timepoint), data: localDate(a.date), giorni_da_inizio: daysBetween(baselineDate(p.id), a.date) };
      if (withItems) t.items.forEach(i => { row[itemVar(t, i)] = a.raw[i.key] ?? null; });
      t.scores.forEach(s => { row[`${t.id}_${s.key}`] = roundTo(r.scores[s.key], s.decimals + 2); });
      row.categoria = r.category; row.note_scoring = r.notes.join('; '); row.note_clinico = a.noteClinico || '';
      return row;
    });
    const ws = rows.length ? XLSX.utils.json_to_sheet(rows, { cellDates: true, dateNF: 'dd/mm/yyyy' }) : XLSX.utils.aoa_to_sheet([['Nessun dato']]);
    XLSX.utils.book_append_sheet(wb, ws, t.name.replace(/[\\/?*[\]:]/g, '').slice(0, 31));
  }
  for (const n of wb.SheetNames) if (n !== 'Legenda') autoWidth(wb.Sheets[n]);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true });
  download(`archivio_esiti${group ? '_' + group.replace(/\W+/g, '_') : ''}_${today()}.xlsx`, new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  toast('File Excel generato');
}
const localDate = iso => { const [y, m, d] = isoDay(iso).split('-').map(Number); return new Date(y, m - 1, d); };
const roundTo = (v, d) => (typeof v === 'number' ? Math.round(v * 10 ** d) / 10 ** d : null);
function autoWidth(ws) {
  if (!ws['!ref']) return;
  const r = XLSX.utils.decode_range(ws['!ref']); const cols = [];
  for (let c = r.s.c; c <= r.e.c; c++) {
    let w = 8;
    for (let rr = r.s.r; rr <= Math.min(r.e.r, 200); rr++) { const cell = ws[XLSX.utils.encode_cell({ r: rr, c })]; if (cell) w = Math.max(w, String(cell.w ?? cell.v).length + 1); }
    cols.push({ wch: Math.min(w, 40) });
  }
  ws['!cols'] = cols;
}

/* ============================================================
   IMPOSTAZIONI E BACKUP
   ============================================================ */
routes.impostazioni = () => {
  const v = $('#view'), st = S.settings;
  v.innerHTML = `
    <h1>Impostazioni</h1>
    <div class="card"><h3 style="margin-top:0">Intestazione dei report</h3>
      <div class="grid2"><label class="f">Struttura / servizio<input id="sStr" value="${esc(st.struttura)}"></label><label class="f">Clinico<input id="sCli" value="${esc(st.clinico)}"></label></div>
      <div class="row" style="margin-top:10px"><div class="spacer"></div><button id="sSave">Salva</button></div></div>

    <div class="card"><h3 style="margin-top:0">Timepoint del protocollo</h3>
      <p class="muted" style="margin-top:0;font-size:.88rem">L'ordine qui stabilisce l'ordine nei grafici, nel foglio Wide e la variabile tp_ordine. Il codice breve diventa parte dei nomi delle colonne Excel: usa lettere e numeri senza spazi.</p>
      <div id="tpl"></div>
      <div class="row" style="margin-top:10px"><button class="secondary" id="tpAdd">+ Aggiungi timepoint</button><div class="spacer"></div><button id="tpSave">Salva timepoint</button></div></div>

    <div class="card"><h3 style="margin-top:0">Backup dell'archivio</h3>
      <p class="muted" style="margin-top:0;font-size:.88rem">I dati sono salvati solo su questo dispositivo, nel browser. Fai backup regolari: il file contiene anche i nomi dei pazienti, conservalo in modo sicuro. Il ripristino unisce il backup ai dati presenti senza duplicare le somministrazioni.</p>
      <div class="row"><button id="bkOut">Scarica backup</button><label class="btn secondary">Ripristina da backup<input type="file" id="bkIn" hidden></label></div></div>

    <div class="card"><h3 style="margin-top:0">Test installati</h3>
      <table><tbody>${TESTS.map(t => `<tr><td><strong>${esc(t.name)}</strong></td><td>${esc(t.fullName)}</td><td class="muted">file «${t.fileTypes.join('», «')}» v${t.versions.join(', ')}</td></tr>`).join('')}</tbody></table></div>

    <div class="card"><h3 style="margin-top:0">Zona pericolosa</h3><button class="danger" id="wipe">Cancella tutti i dati</button></div>`;
  let tps = st.timepoints.map(t => ({ ...t }));
  const drawTp = () => {
    $('#tpl').innerHTML = tps.map((t, i) => `<div class="row" style="margin-bottom:6px" data-i="${i}">
      <input class="tid" value="${esc(t.id)}" style="width:90px" placeholder="Codice"><input class="tlab" value="${esc(t.label)}" style="flex:1;min-width:150px" placeholder="Descrizione">
      <button class="ghost small up" ${i ? '' : 'disabled'} aria-label="Su">↑</button><button class="ghost small down" ${i < tps.length - 1 ? '' : 'disabled'} aria-label="Giù">↓</button><button class="ghost small rm" aria-label="Rimuovi">✕</button></div>`).join('');
    $$('#tpl [data-i]').forEach(row => {
      const i = +row.dataset.i;
      $('.tid', row).oninput = e => { tps[i].id = e.target.value.trim(); };
      $('.tlab', row).oninput = e => { tps[i].label = e.target.value; };
      $('.up', row).onclick = () => { [tps[i - 1], tps[i]] = [tps[i], tps[i - 1]]; drawTp(); };
      $('.down', row).onclick = () => { [tps[i + 1], tps[i]] = [tps[i], tps[i + 1]]; drawTp(); };
      $('.rm', row).onclick = () => {
        const n = S.admins.filter(a => a.timepoint === tps[i].id).length;
        if (n && !confirm(`${n} somministrazioni usano ${tps[i].id}: resteranno con quel codice ma senza timepoint valido finché non lo ripristini. Rimuovere?`)) return;
        tps.splice(i, 1); drawTp();
      };
    });
  };
  drawTp();
  $('#tpAdd').onclick = () => { tps.push({ id: '', label: '' }); drawTp(); };
  $('#tpSave').onclick = async () => {
    if (tps.some(t => !/^[A-Za-z0-9_]+$/.test(t.id))) { alert('Ogni timepoint deve avere un codice con sole lettere, numeri o _ (senza spazi).'); return; }
    if (new Set(tps.map(t => t.id)).size !== tps.length) { alert('I codici dei timepoint devono essere diversi tra loro.'); return; }
    S.settings.timepoints = tps; await saveSettings(); toast('Timepoint salvati');
  };
  $('#sSave').onclick = async () => { S.settings.struttura = $('#sStr').value; S.settings.clinico = $('#sCli').value; await saveSettings(); toast('Salvato'); };
  $('#bkOut').onclick = () => {
    const data = { app: 'archivio-esiti', versione: 1, esportatoIl: new Date().toISOString(), settings: S.settings, patients: S.patients, admins: S.admins };
    download(`backup_archivio_esiti_${today()}.json`, new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  };
  $('#bkIn').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      toast('Ripristino in corso…', 60000);
      const d = JSON.parse(await f.text());
      if (d.app !== 'archivio-esiti') throw new Error('Il file non è un backup dell\'Archivio Esiti');
      const r = await restoreBackup(d);
      toast(`Ripristino completato: ${r.p} pazienti e ${r.a} somministrazioni aggiunti`, 6000);
      alert(`Ripristino completato: ${r.p} pazienti e ${r.a} somministrazioni aggiunti.`);
      render();
    } catch (err) { alert('Ripristino non riuscito: ' + err.message); }
  };
  $('#wipe').onclick = async () => {
    if (prompt('Per cancellare definitivamente tutti i pazienti e le somministrazioni scrivi CANCELLA') !== 'CANCELLA') return;
    await DB.clear('patients'); await DB.clear('admins'); await loadAll(); resultCache.clear(); toast('Archivio svuotato');
  };
};

async function restoreBackup(d) {
  let p = 0, a = 0;
  const idMap = {};
  const newP = [], newA = [];
  const byCode = new Map(S.patients.map(x => [normCode(x.code), x]));
  const byId = new Map(S.patients.map(x => [x.id, x]));
  for (const bp of d.patients || []) {
    const ex = byId.get(bp.id) || byCode.get(normCode(bp.code));
    if (ex) { idMap[bp.id] = ex.id; continue; }
    newP.push(bp); byId.set(bp.id, bp); byCode.set(normCode(bp.code), bp); idMap[bp.id] = bp.id; p++;
  }
  const seenId = new Set(S.admins.map(x => x.id));
  const seenSrc = new Set(S.admins.filter(x => x.sourceId).map(x => x.testId + '|' + x.sourceId));
  for (const ba of d.admins || []) {
    const sk = ba.sourceId ? ba.testId + '|' + ba.sourceId : null;
    if (seenId.has(ba.id) || (sk && seenSrc.has(sk))) continue;
    seenId.add(ba.id); if (sk) seenSrc.add(sk);
    newA.push({ ...ba, patientId: idMap[ba.patientId] || ba.patientId }); a++;
  }
  if (newP.length) await DB.putMany('patients', newP);
  if (newA.length) await DB.putMany('admins', newA);
  if (d.settings && d.settings.timepoints) {
    for (const tp of d.settings.timepoints) if (!S.settings.timepoints.some(x => x.id === tp.id)) S.settings.timepoints.push(tp);
    if (!S.settings.struttura) S.settings.struttura = d.settings.struttura || '';
    if (!S.settings.clinico) S.settings.clinico = d.settings.clinico || '';
    await saveSettings();
  }
  await loadAll(); resultCache.clear();
  return { p, a };
}

/* ---------- Avvio ---------- */
(async () => {
  try {
    await loadAll();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {
    $('#view').innerHTML = `<div class="card">Impossibile aprire il database locale: ${esc(e.message)}</div>`; return;
  }
  if (typeof RID_INIT === 'function') RID_INIT(routes);
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
