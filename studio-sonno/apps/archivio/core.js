/* ============================================================
   Archivio Esiti – nucleo: registro dei test, database locale, utilità
   ============================================================ */
'use strict';

/* ---------- Registro dei moduli test ----------
   Ogni questionario è un modulo in /tests che chiama registerTest({...}).
   Campi richiesti di un modulo:
     id          identificativo breve (es. 'isi')
     name        nome breve mostrato (es. 'ISI')
     fullName    nome esteso
     fileTypes   valori ammessi del campo "tipo" nei file esportati dalla PWA paziente
     versions    versioni del formato file accettate
     items       [{key, label}] variabili grezze esportate (nell'ordine)
     scores      [{key, label, decimals}] punteggi calcolati; il primo è il punteggio principale
     range       [min, max] del punteggio principale (per i grafici)
     higherIsWorse  true se un punteggio più alto indica un quadro peggiore
     parse(record)  -> oggetto {chiave: valore} delle risposte (valida il formato)
     score(raw)     -> {scores:{chiave:valore}, category:'...', notes:[...]}
     reference      testo con riferimenti bibliografici e criteri interpretativi
*/
const TESTS = [];
function registerTest(def) {
  const req = ['id', 'name', 'fullName', 'fileTypes', 'items', 'scores', 'parse', 'score'];
  for (const k of req) if (!def[k]) throw new Error(`Modulo test incompleto: manca "${k}"`);
  if (TESTS.some(t => t.id === def.id)) throw new Error(`Test duplicato: ${def.id}`);
  def.versions = def.versions || [1];
  TESTS.push(def);
}
const testById = id => TESTS.find(t => t.id === id);

/* ---------- Pannelli trasversali (letture che combinano più test) ----------
   Ogni pannello in /pannelli chiama registerPanel({ id, html(p, forPrint), sheet(tids, pats, ad) }):
     html   -> HTML da mostrare nella scheda paziente e nel report (stringa vuota se non pertinente)
     sheet  -> facoltativo: { name, rows } da aggiungere all'export Excel (null se non pertinente) */
const PANNELLI = [];
function registerPanel(def) { if (!def.id || !def.html) throw new Error('Pannello incompleto'); PANNELLI.push(def); }
const testByFileType = tipo => TESTS.find(t => t.fileTypes.includes(tipo));

/* ---------- Database locale (IndexedDB) ---------- */
const DB = (() => {
  const NAME = 'archivio-esiti', VER = 1;
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('patients')) db.createObjectStore('patients', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('admins')) {
          const s = db.createObjectStore('admins', { keyPath: 'id' });
          s.createIndex('patientId', 'patientId');
          s.createIndex('sourceId', 'sourceId');
        }
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let out;
      Promise.resolve(fn(s)).then(v => { out = v; });
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }
  const req2p = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return {
    all: store => tx(store, 'readonly', s => req2p(s.getAll())),
    get: (store, key) => tx(store, 'readonly', s => req2p(s.get(key))),
    put: (store, obj) => tx(store, 'readwrite', s => { s.put(obj); }),
    putMany: (store, arr) => tx(store, 'readwrite', s => { arr.forEach(o => s.put(o)); }),
    del: (store, key) => tx(store, 'readwrite', s => { s.delete(key); }),
    clear: store => tx(store, 'readwrite', s => { s.clear(); }),
  };
})();

/* ---------- Utilità ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const normCode = c => String(c ?? '').trim().toUpperCase();
function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function isoDay(iso) { // YYYY-MM-DD in ora locale
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fmtNum(v, dec = 0) {
  if (v === null || v === undefined || v === '' || Number.isNaN(v)) return '—';
  if (typeof v !== 'number') return esc(v);
  return v.toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
function stats(values) {
  const v = values.filter(x => typeof x === 'number' && !Number.isNaN(x));
  const n = v.length;
  if (!n) return { n: 0 };
  const mean = v.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null;
  const s = [...v].sort((a, b) => a - b);
  const median = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  return { n, mean, sd, median, min: s[0], max: s[n - 1] };
}
/* Controlli sui valori grezzi, usati dai moduli */
function checkInt(v, min, max, label) {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
    throw new Error(`${label}: valore non valido (${JSON.stringify(v)}), atteso intero ${min}–${max}`);
  return v;
}
function checkNum(v, min, max, label) {
  if (typeof v !== 'number' || Number.isNaN(v) || v < min || v > max)
    throw new Error(`${label}: valore non valido (${JSON.stringify(v)}), atteso numero ${min}–${max}`);
  return v;
}
function checkTime(v, label) {
  if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v))
    throw new Error(`${label}: orario non valido (${JSON.stringify(v)}), atteso HH:MM`);
  return v;
}
