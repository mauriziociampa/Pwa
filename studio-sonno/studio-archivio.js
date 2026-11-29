/* Studio Sonno – collegamento tra l'Archivio Esiti e i test incorporati.
   - Raccoglie le compilazioni presenti nei test (e le schede/diari inviati dall'Anamnesi e dal Diario)
     non ancora archiviate e le propone nella pagina Importa.
   - I file importati nell'Archivio vengono copiati anche nell'area clinico del test corrispondente. */
(function () {
  'use strict';
  if (!window.StudioPonte || !StudioPonte.attivo) return;
  var OWN = { ess: 1, shi: 1, meqr: 2, msq: 1, psas: 1, qsd: 1, fss: 1, rusated: 1 };            // app: versione del file
  var ORIG = { dbas16: ['dbas16.v1', 1], psqi: ['psqi.v1', 1], isi: ['isi.v1', 2] }; // app: [archivio locale, versione]
  function L(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function W(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function base(r) { return { id: String(r.id), code: r.code, completedAt: r.completedAt, answers: r.answers }; }

  function raccogli() {
    var have = new Set(S.admins.map(function (a) { return a.testId + '|' + a.sourceId; }));
    var files = [];
    Object.keys(OWN).forEach(function (p) {
      var m = new Map();
      (L(p + '.clinico.registrazioni') || []).concat(L(p + '.paziente.compilazioni') || []).forEach(function (r) {
        if (r && r.id && r.answers && !m.has(String(r.id))) m.set(String(r.id), base(r));
      });
      var recs = Array.from(m.values()).filter(function (r) { return !have.has(p + '|' + r.id); });
      if (recs.length) files.push({ nome: (p === 'rusated' ? 'Ru-SATED' : p.toUpperCase()) + ' (Studio Sonno)', dati: { tipo: p + '-risposte', versione: OWN[p], records: recs } });
    });
    Object.keys(ORIG).forEach(function (p) {
      var d = L(ORIG[p][0]);
      if (p === 'isi' && d && d.ver !== 2) return;   // dati da aggiornare: si aggiornano aprendo l'app ISI
      var recs = (d && Array.isArray(d.records) ? d.records : []).filter(function (r) { return r && r.id && !have.has(p + '|' + r.id); }).map(base);
      if (recs.length) files.push({ nome: p.toUpperCase() + ' (Studio Sonno)', dati: { tipo: p + '-risposte', versione: ORIG[p][1], records: recs } });
    });
    (L('studioSonno.outbox') || []).forEach(function (o) {
      var d = o && o.dati; if (!d) return;
      var t = TESTS.find(function (x) { return x.fileTypes.indexOf(d.tipo) >= 0; }); if (!t) return;
      var recs = (Array.isArray(d.records) ? d.records : d.record ? [d.record] : []).filter(function (r) { return !have.has(t.id + '|' + r.id); });
      if (recs.length) files.push({ nome: t.name + ' (inviato da Studio Sonno)', dati: { tipo: d.tipo, versione: d.versione, records: recs } });
    });
    return files;
  }
  function quante(files) { return files.reduce(function (s, f) { return s + f.dati.records.length; }, 0); }
  function giaInElenco(files) {
    var inPend = new Set(S.pending.map(function (p) { return p.testId + '|' + p.sourceId; }));
    return files.map(function (f) {
      var t = TESTS.find(function (x) { return x.fileTypes.indexOf(f.dati.tipo) >= 0; });
      return { nome: f.nome, dati: Object.assign({}, f.dati, { records: f.dati.records.filter(function (r) { return !inPend.has(t.id + '|' + r.id); }) }) };
    }).filter(function (f) { return f.dati.records.length; });
  }
  function banner(perImport) {
    var files = giaInElenco(raccogli()), n = quante(files);
    var view = document.getElementById('view'); if (!view || !n) return;
    var box = document.createElement('div');
    box.className = 'card'; box.id = 'studioBanner';
    box.style.cssText = 'border-color:var(--accent);background:var(--accent-soft)';
    var dett = files.map(function (f) { return f.dati.records.length + ' ' + f.nome.replace(/ \(.*\)$/, ''); }).join(', ');
    box.innerHTML = '<strong>' + n + (n === 1 ? ' compilazione' : ' compilazioni') + ' nei test di Studio Sonno non ancora archiviat' + (n === 1 ? 'a' : 'e') + '</strong>'
      + '<div class="muted" style="margin:4px 0 10px;font-size:.9rem">' + dett + '</div>'
      + (perImport ? '<button id="studioAdd">Aggiungi all\'elenco da importare</button>' : '<a class="btn" href="#import">Vai a Importa</a>');
    view.insertBefore(box, view.firstChild);
    var b = document.getElementById('studioAdd');
    if (b) b.onclick = function () {
      readFiles(files.map(function (f) { return new File([JSON.stringify(f.dati)], f.nome + '.json', { type: 'application/json' }); }));
      box.remove();
    };
  }
  ['import', 'pazienti'].forEach(function (r) {
    var orig = routes[r];
    routes[r] = function () { var out = orig.apply(this, arguments); setTimeout(function () { if (!document.getElementById('studioBanner')) banner(r === 'import'); }, 0); return out; };
  });

  /* file importati nell'Archivio → anche nell'area clinico del test */
  var _ap = addPending;
  addPending = function (t, rec, fileName, versione) {
    var n0 = S.pending.length; var out = _ap.apply(this, arguments);
    for (var i = n0; i < S.pending.length; i++) S.pending[i]._rec = rec;
    return out;
  };
  function scriviNelTest(p) {
    var rec = p._rec; if (!rec || !rec.id || !Array.isArray(rec.answers) && typeof rec.answers !== 'object') return;
    var id = p.testId;
    if (OWN[id] && p.fileVersion === OWN[id]) {
      var k = id + '.clinico.registrazioni', l = L(k) || [];
      if (!l.some(function (r) { return String(r.id) === String(rec.id); })) {
        l.push({ id: String(rec.id), code: String(rec.code || '').trim().toUpperCase(), completedAt: rec.completedAt, answers: rec.answers }); W(k, l);
      }
    } else if (ORIG[id] && p.fileVersion === ORIG[id][1]) {
      var key = ORIG[id][0], d = L(key) || (id === 'isi' ? { ver: 2, pin: null, records: [] } : { pin: null, records: [] });
      if (id === 'isi' && d.ver !== 2) return;
      if (!d.records.some(function (r) { return String(r.id) === String(rec.id); })) {
        d.records.push({ id: rec.id, code: String(rec.code || ''), completedAt: rec.completedAt, answers: rec.answers, source: 'importato', note: '', reviewed: false }); W(key, d);
      }
    }
  }
  var _ci = commitImport;
  commitImport = async function () {
    var sel = S.pending.filter(function (p) { return !p.error && p.include; });
    await _ci.apply(this, arguments);
    sel.filter(function (p) { return S.pending.indexOf(p) < 0; }).forEach(scriviNelTest);
  };
})();
