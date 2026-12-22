/* Modulo Diario del sonno – valori medi di un periodo di registrazione
   Fonti accettate:
   - file del Calcolatore clinico («Esporta per l'Archivio Esiti»): {"tipo":"diario-sonno", records:[{answers:{dal, al, notti:[...]}}]}
   - backup JSON del Diario del sonno paziente (format «diario-sonno-raw-v3»): tutto il file = un periodo
   - JSON del Convertitore dei diari Excel (elenco di notti): tutto il file = un periodo
   Gli indici per notte sono calcolati con le stesse formule del Calcolatore clinico. */
(function () {
  const toMin = s => { if (!s || !String(s).includes(':')) return null; const [h, m] = String(s).split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null; };
  const dur = (a, b) => { if (a == null || b == null) return null; let n = b - a; if (n < 0) n += 1440; return n; };
  const num = v => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const avg = a => { const v = a.filter(x => x != null && Number.isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const sd = a => { const v = a.filter(x => x != null && Number.isFinite(x)); if (v.length < 2) return null; const m = v.reduce((t, x) => t + x, 0) / v.length; return Math.sqrt(v.reduce((t, x) => t + (x - m) ** 2, 0) / (v.length - 1)); };
  const cv = a => { const v = a.filter(x => x != null && Number.isFinite(x)), s = sd(v); if (v.length < 2 || s == null) return null; const m = v.reduce((t, x) => t + x, 0) / v.length; return m === 0 ? null : 100 * s / m; };
  // orari su scala notturna continua (prima delle 18:00 = giorno dopo); punto medio come nel Calcolatore clinico
  const night = t => (t == null ? null : (t < 1080 ? t + 1440 : t));
  const midpoint = (a, b) => { if (a == null || b == null) return null; let d = b - a; if (d < 0) d += 1440; if (d <= 0 || d > 1440) return null; return (a + d / 2) % 1440; };
  const clock = (n, f) => night(toMin(n[f]));
  // BSRI (variante comportamentale dello SRI) stimato dal diario (Phillips et al. 2017): quota di minuti nello stesso stato a 24 h di distanza,
  // su notti consecutive, riscalata da -100 a +100. Stato = «a letto per dormire» dal tentativo di dormire all'alzata
  // (include SOL, WASO e veglia terminale, che non dipendono dalle scelte del paziente); fuori da questo intervallo = altro stato.
  function sleepMask(e) {
    const tryS = toMin(e.trySleep), out = toMin(e.outBed);
    if (tryS == null || out == null) return null;
    const r = t => ((t - 720) % 1440 + 1440) % 1440, on = r(tryS), off = r(out);
    if (!(off > on)) return null;
    const m = new Uint8Array(1440); for (let i = on; i < off; i++) m[i] = 1;
    return m;
  }
  function sriDiary(cs) {
    const v = cs.slice().sort((x, y) => String(x.n.date).localeCompare(String(y.n.date)));
    let uguali = 0, coppie = 0, prev = null;
    for (const x of v) {
      const m = sleepMask(x.n), day = Date.parse(x.n.date + 'T00:00:00Z') / 86400000;
      if (!m || !Number.isFinite(day)) { prev = null; continue; }
      if (prev && day - prev.day === 1) { for (let i = 0; i < 1440; i++) if (m[i] === prev.m[i]) uguali++; coppie++; }
      prev = { day, m };
    }
    return { coppie, sri: coppie ? -100 + 200 * uguali / (coppie * 1440) : null };
  }
  // WISQ (Weekly Index of Sleep Quality), come nel Calcolatore clinico: notte buona SE >= 85 (2 punti), intermedia 75–84,9 (1), scarsa < 75 (0);
  // notti problematiche q = scarse + intermedie/3, penalità progressiva q(q-1)/2 (zero se q <= 1); WISQ = 100 × (punti − penalità) / (2 × notti con SE valida), minimo 0;
  // settimane = blocchi di 7 giorni dalla prima notte del periodo, calcolato con almeno 5 notti con SE valida.
  // IC (indice di consecutività): pesi notte buona 0, intermedia 1/3, scarsa 1; K = somma dei prodotti dei pesi sulle coppie di notti consecutive (calcolo continuo: compresa la coppia di raccordo con l'ultima notte della settimana precedente)
  // entrambe valide; IC = 100 × (1 − K / coppie), con almeno 5 notti valide e 3 coppie. WISQ-c = 3/4 × WISQ + 1/4 × IC (peso convenzionale, da validare).
  function wisqSettimane(cs) {
    const v = cs.filter(x => Number.isFinite(Date.parse(x.n.date + 'T00:00:00Z'))).sort((x, y) => String(x.n.date).localeCompare(String(y.n.date)));
    if (!v.length) return [];
    const d0 = Date.parse(v[0].n.date + 'T00:00:00Z') / 86400000, W = [];
    for (const x of v) { const g = Math.round(Date.parse(x.n.date + 'T00:00:00Z') / 86400000 - d0), k = Math.floor(g / 7); (W[k] = W[k] || []).push(x); x._g = g - 7 * k; }
    const pesi = W.map(w => { const p = [null, null, null, null, null, null, null]; if (w) for (const x of w) { const se = x.c.se; if (se == null || !Number.isFinite(se)) continue; p[x._g] = se >= 85 ? 0 : se >= 75 ? 1 / 3 : 1; } return p; });
    return W.map((w, kk) => {
      if (!w) return null;
      let b = 0, i = 0, s = 0; const p = pesi[kk];
      for (const x of w) { const se = x.c.se; if (se == null || !Number.isFinite(se)) continue; if (se >= 85) b++; else if (se >= 75) i++; else s++; }
      const n = b + i + s;
      const q = s + i / 3, pen = q > 1 ? q * (q - 1) / 2 : 0;
      const wisq = n >= 5 ? Math.max(0, 100 * (2 * b + i - pen) / (2 * n)) : null;
      let coppie = 0, K = 0;
      for (let j = 0; j < 6; j++) if (p[j] != null && p[j + 1] != null) { coppie++; K += p[j] * p[j + 1]; }
      // calcolo continuo: coppia di raccordo tra l'ultima notte della settimana precedente e la prima di questa
      const pp = pesi[kk - 1]; if (pp && pp[6] != null && p[0] != null) { coppie++; K += pp[6] * p[0]; }
      const ic = n >= 5 && coppie >= 3 ? 100 * (1 - K / coppie) : null;
      return { n, scarse: s, wisq, ic, wisqc: wisq != null && ic != null ? 0.75 * wisq + 0.25 * ic : null };
    }).filter(Boolean);
  }
  // stessa funzione calc() del Calcolatore clinico
  function calc(e) {
    const bed = toMin(e.bed), tryS = toMin(e.trySleep), final = toMin(e.finalWake), out = toMin(e.outBed);
    const tib = dur(bed, out), preSleep = dur(bed, tryS), terminal = dur(final, out), sleepWindow = dur(tryS, out);
    let tst = sleepWindow == null || e.sol == null || e.waso == null || terminal == null ? null : sleepWindow - e.sol - e.waso - terminal;
    const valid = tib != null && preSleep != null && terminal != null && sleepWindow != null && tib > 0 && preSleep <= tib && out >= final && terminal <= sleepWindow && e.sol >= 0 && e.waso >= 0 && tst >= 0 && tst <= tib;
    if (!valid) tst = null;
    const se = tst != null && tib > 0 ? 100 * tst / tib : null;
    const dse = tst != null && e.sol != null && e.waso != null && terminal != null ? e.sol + tst + e.waso + terminal : null;
    const se1 = tst != null && dse != null && dse > 0 ? 100 * tst / dse : null;
    return { tib, tst, se, dse, se1 };
  }
  const notte = e => ({
    date: String(e.date || '').slice(0, 10), bed: e.bed || null, trySleep: e.trySleep || null, finalWake: e.finalWake || null, outBed: e.outBed || null,
    sol: num(e.sol), awakenings: num(e.awakenings), waso: num(e.waso), sleepiness: num(e.sleepiness), quality: num(e.quality), rested: num(e.rested), nap: num(e.nap),
  });
  function recordDaNotti(list, code, extra) {
    const notti = list.map(notte).filter(n => /^\d{4}-\d\d-\d\d$/.test(n.date)).sort((a, b) => a.date.localeCompare(b.date));
    if (!notti.length) return null;
    const dal = notti[0].date, al = notti[notti.length - 1].date;
    const c = String(code || '').trim().toUpperCase();
    const [y, m, d] = al.split('-').map(Number);
    return { id: `diario_${c || 'SENZACODICE'}_${dal}_${al}`, code: c, completedAt: new Date(y, m - 1, d, 12).toISOString(), answers: { dal, al, codiceDiario: c || null, prescrizione: { bed: null, wake: null }, notti, ...extra } };
  }

  registerTest({
    id: 'diario',
    name: 'Diario',
    fullName: 'Diario del sonno – valori medi del periodo',
    fileTypes: ['diario-sonno'],
    versions: [1],
    /* Riconosce anche i file del diario paziente e del convertitore, che non hanno il campo «tipo» */
    adapt(data) {
      if (data && typeof data === 'object' && !Array.isArray(data) && /^diario-sonno-raw/.test(data.format || '') && Array.isArray(data.entries)) {
        const r = recordDaNotti(data.entries, data.patientCode || (data.entries.find(e => e.patientCode) || {}).patientCode);
        return r ? { tipo: 'diario-sonno', versione: 1, records: [r] } : null;
      }
      if (Array.isArray(data) && data.length && data.every(e => e && typeof e === 'object' && 'date' in e && ('bed' in e || 'outBed' in e))) {
        const r = recordDaNotti(data, (data.find(e => e.patientCode) || {}).patientCode);
        return r ? { tipo: 'diario-sonno', versione: 1, records: [r] } : null;
      }
      return null;
    },
    items: [
      { key: 'dal', label: 'Periodo: dal' }, { key: 'al', label: 'Periodo: al' },
      { key: 'nNotti', label: 'Notti registrate' },
      { key: 'rxBed', label: 'Coricamento prescritto' }, { key: 'rxWake', label: 'Alzata prescritta' },
      { key: 'codiceDiario', label: 'Codice del diario' },
    ],
    scores: [
      { key: 'se', label: 'SE media (%)', decimals: 1 },
      { key: 'tst', label: 'TST medio (min)', decimals: 0 },
      { key: 'tib', label: 'TIB medio (min)', decimals: 0 },
      { key: 'sol', label: 'SOL media (min)', decimals: 0 },
      { key: 'waso', label: 'WASO medio (min)', decimals: 0 },
      { key: 'risvegli', label: 'Risvegli medi', decimals: 1 },
      { key: 'se1', label: 'SE1 media (%)', decimals: 1 },
      { key: 'dse', label: 'DSE medio (min)', decimals: 0 },
      { key: 'sonnolenza', label: 'Sonnolenza media (0–5)', decimals: 1 },
      { key: 'riposo', label: 'Riposo medio (0–5)', decimals: 1 },
      { key: 'nValide', label: 'Notti con TST calcolabile', decimals: 0 },
      { key: 'bsri', label: 'BSRI (tentativo di dormire – alzata)', decimals: 1 },
      { key: 'bsriCoppie', label: 'Coppie di notti consecutive per BSRI', decimals: 0 },
      { key: 'wisq', label: 'WISQ medio (settimane valide)', decimals: 0 },
      { key: 'wisqMin', label: 'WISQ minimo (settimana peggiore)', decimals: 0 },
      { key: 'wisqSett', label: 'Settimane valide per WISQ', decimals: 0 },
      { key: 'ic', label: 'IC medio – consecutività (settimane calcolabili)', decimals: 0 },
      { key: 'wisqc', label: 'WISQ-c medio (settimane calcolabili)', decimals: 0 },
      { key: 'wisqcMin', label: 'WISQ-c minimo (settimana peggiore)', decimals: 0 },
      { key: 'wisqcSett', label: 'Settimane con WISQ-c calcolabile', decimals: 0 },
      { key: 'notteScarse', label: 'Notti scarse (SE < 75%)', decimals: 0 },
      { key: 'sdSol', label: 'DS SOL (min)', decimals: 1 },
      { key: 'cvSol', label: 'CV SOL (%)', decimals: 1 },
      { key: 'sdWaso', label: 'DS WASO (min)', decimals: 1 },
      { key: 'cvWaso', label: 'CV WASO (%)', decimals: 1 },
      { key: 'sdBed', label: 'DS messa a letto (min)', decimals: 0 },
      { key: 'sdTry', label: 'DS inizio sonno (min)', decimals: 0 },
      { key: 'sdFinal', label: 'DS fine sonno (min)', decimals: 0 },
      { key: 'sdOut', label: 'DS alzata (min)', decimals: 0 },
      { key: 'sdMidTib', label: 'DS punto medio a letto (min)', decimals: 0 },
      { key: 'sdMidSonno', label: 'DS punto medio del sonno (min)', decimals: 0 },
    ],
    range: [0, 100],
    higherIsWorse: false,
    threshold: 85,
    parse(record) {
      const a = record.answers;
      if (!a || !Array.isArray(a.notti) || !a.notti.length) throw new Error('Diario: nessuna notte nel file');
      const notti = a.notti.map(notte).filter(n => /^\d{4}-\d\d-\d\d$/.test(n.date)).sort((x, y) => x.date.localeCompare(y.date));
      if (!notti.length) throw new Error('Diario: notti senza data valida');
      const rx = a.prescrizione || {};
      return {
        dal: a.dal || notti[0].date, al: a.al || notti[notti.length - 1].date, nNotti: notti.length,
        rxBed: rx.bed || null, rxWake: rx.wake || null, codiceDiario: a.codiceDiario || null, notti,
      };
    },
    score(raw) {
      const cs = raw.notti.map(n => ({ n, c: calc(n) }));
      const scores = {
        se: avg(cs.map(x => x.c.se)), tst: avg(cs.map(x => x.c.tst)), tib: avg(cs.map(x => x.c.tib)),
        sol: avg(raw.notti.map(n => n.sol)), waso: avg(raw.notti.map(n => n.waso)), risvegli: avg(raw.notti.map(n => n.awakenings)),
        se1: avg(cs.map(x => x.c.se1)), dse: avg(cs.map(x => x.c.dse)),
        sonnolenza: avg(raw.notti.map(n => n.sleepiness)), riposo: avg(raw.notti.map(n => n.rested)),
        nValide: cs.filter(x => x.c.tst != null).length,
        sdSol: sd(raw.notti.map(n => n.sol)), cvSol: cv(raw.notti.map(n => n.sol)), sdWaso: sd(raw.notti.map(n => n.waso)), cvWaso: cv(raw.notti.map(n => n.waso)),
        bsri: sriDiary(cs).sri, bsriCoppie: sriDiary(cs).coppie,
        sdBed: sd(raw.notti.map(n => clock(n, 'bed'))), sdTry: sd(raw.notti.map(n => clock(n, 'trySleep'))),
        sdFinal: sd(raw.notti.map(n => clock(n, 'finalWake'))), sdOut: sd(raw.notti.map(n => clock(n, 'outBed'))),
        sdMidTib: sd(raw.notti.map(n => night(midpoint(toMin(n.bed), toMin(n.outBed))))),
        sdMidSonno: sd(raw.notti.map(n => night(midpoint(toMin(n.trySleep), toMin(n.finalWake))))),
      };
      const ws = wisqSettimane(cs), wv = ws.filter(w => w.wisq != null).map(w => w.wisq);
      scores.wisq = avg(wv); scores.wisqMin = wv.length ? Math.min(...wv) : null; scores.wisqSett = wv.length;
      const cw = ws.filter(w => w.wisqc != null);
      scores.ic = cw.length ? avg(cw.map(w => w.ic)) : null; scores.wisqc = cw.length ? avg(cw.map(w => w.wisqc)) : null;
      scores.wisqcMin = cw.length ? Math.min(...cw.map(w => w.wisqc)) : null; scores.wisqcSett = cw.length;
      scores.notteScarse = cs.filter(x => x.c.se != null && Number.isFinite(x.c.se) && x.c.se < 75).length;
      const notes = [];
      if (scores.nValide < raw.nNotti) notes.push(`${raw.nNotti - scores.nValide} notti con dati incompleti o incoerenti escluse dal calcolo di TST e SE`);
      if (raw.nNotti < 7) notes.push('Periodo inferiore a 7 notti');
      const fmt = v => v.toLocaleString('it-IT', { maximumFractionDigits: 1 });
      const category = scores.se == null ? 'SE non calcolabile'
        : `SE media ${fmt(scores.se)}% (${scores.se >= 85 ? '85% o più' : 'sotto l’85%'}) · TST medio ${Math.floor(scores.tst / 60)} h ${String(Math.round(scores.tst % 60)).padStart(2, '0')} min`;
      return { scores, category, notes };
    },
    reference: 'Valori medi delle notti del periodo, calcolati per notte con le formule del Calcolatore clinico: TIB = ingresso a letto → uscita dal letto; TST = (tentativo di dormire → uscita dal letto) − SOL − WASO − veglia terminale; SE = TST/TIB × 100; DSE = SOL + TST + WASO + veglia terminale; SE1 = TST/DSE × 100. Le notti con dati incoerenti sono escluse dal calcolo di TST, SE, DSE e SE1. BSRI (Behavioral Sleep Regularity Index) da diario, variante comportamentale dello SRI di Phillips et al. 2017 e non confrontabile con esso: quota di minuti nello stesso stato a 24 h di distanza su notti consecutive, da -100 a +100 (100 = perfettamente regolare); stato = a letto per dormire dal tentativo di dormire (inizio, non l’addormentamento: SOL inclusa) all’alzata (fine: veglia terminale inclusa); inizio e fine dipendono entrambi dalle scelte del soggetto; altrimenti fuori dal letto. Variabilità di SOL e WASO: DS campionaria (min) e CV = DS/media × 100 sulle notti del periodo (CV non calcolabile con media nulla). Regolarità: deviazione standard campionaria (min) di messa a letto, inizio sonno, fine sonno, alzata e dei punti medi (a letto; del sonno), calcolata sulle notti del periodo con orari su scala notturna continua (prima delle 18:00 = giorno dopo). WISQ (Weekly Index of Sleep Quality), indice descrittivo non validato basato solo sulla SE: notte buona SE ≥ 85% (2 punti), intermedia 75–84,9% (1 punto), scarsa < 75% (0 punti); penalità progressiva sulle notti problematiche q = scarse + intermedie/3 (tre intermedie valgono una scarsa): penalità = q(q−1)/2, zero se q ≤ 1; WISQ = 100 × (punti − penalità) / (2 × notti con SE valida), minimo 0; fasce ≥ 75 buona, 55–74 discreta, < 55 non ottimale; settimane = blocchi di 7 giorni dalla prima notte del periodo, con almeno 5 notti con SE valida; nell’Archivio: media e minimo dei WISQ settimanali del periodo. IC (indice di consecutività): misura quanto le notti problematiche sono isolate; pesi notte buona 0, intermedia 1/3, scarsa 1; K = somma dei prodotti dei pesi sulle coppie di notti consecutive entrambe valide, compresa quella di raccordo con l’ultima notte della settimana precedente (calcolo continuo); IC = 100 × (1 − K / coppie valide), 100 = nessuna notte problematica adiacente a un’altra. WISQ-c = ¾ × WISQ + ¼ × IC; peso ¼ convenzionale, da validare (indicazione indiretta da Perlis et al., 2014, https://doi.org/10.1111/jsr.12150). IC e WISQ-c si calcolano con almeno 5 notti valide e 3 coppie di notti consecutive valide; il WISQ-c non è mai inferiore al WISQ e le fasce del WISQ non vi si applicano. Soglia di riferimento sul grafico: SE 85%. Stime da dati auto-riferiti.',
  });
})();
