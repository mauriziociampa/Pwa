/* Report PDF con storico del paziente – modulo comune alle PWA dei questionari.
   Viene caricato solo nell'area clinico, insieme a vendor/jspdf.umd.min.js.
   Ogni app passa una configurazione (cfg) che descrive il proprio test:
   {
     test, nome, fileTag,
     score(answers) -> oggetto punteggi (o null),
     main: { label, min, max, ticks:[...], dec, value(s) },
     cutoff: { value, label } | null,          // linea tratteggiata sul grafico
     bands:  [{ max, color:[r,g,b] }] | null,   // fasce colorate sul grafico
     interp(s) -> testo dell'interpretazione,
     groups: [{ title, rows:[{ label, dec, value(s) }] }],
     items(records) -> { title, rows:[{ label, value(record) }] },
     legend, refs
   } */
(function (root) {
  'use strict';

  var ACC = [15, 110, 120], INK = [20, 33, 43], MUT = [88, 104, 115], LINE = [205, 214, 220], HEAD = [236, 241, 244];

  // Caratteri non presenti nei font standard del PDF
  function safe(t) {
    return String(t == null ? '' : t)
      .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[◀▶]/g, '')
      .replace(/[  ]/g, ' ');
  }
  function fnum(v, d) {
    if (v === null || v === undefined || (typeof v === 'number' && isNaN(v))) return '—';
    if (typeof v !== 'number') return safe(v);
    return v.toLocaleString('it-IT', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  function fdate(iso) { var d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function fdt(iso) { var d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function day(iso) { var d = new Date(); if (iso) d = new Date(iso); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function normCode(c) { return String(c == null ? '' : c).trim().toUpperCase(); }
  function fileSafe(s) { return String(s).trim().replace(/[^\w-]+/g, '_') || 'paziente'; }

  function build(cfg, list, code) {
    var doc = new root.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    var PW = 210, PH = 297, M = 15, CW = PW - 2 * M, rowH = 7;
    var y = M;
    var scores = list.map(function (r) { return cfg.score(r); });
    function color(c) { doc.setTextColor(c[0], c[1], c[2]); }
    function font(st, sz) { doc.setFont('helvetica', st); doc.setFontSize(sz); }
    function need(h) { if (y + h > PH - M - 8) { doc.addPage(); y = M; } }
    function line() { doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.2); doc.line(M, y, M + CW, y); }
    function section(t) {
      need(16); y += 6; font('bold', 12); color(ACC); doc.text(safe(t), M, y); y += 1.8;
      doc.setDrawColor(ACC[0], ACC[1], ACC[2]); doc.setLineWidth(0.3); doc.line(M, y, M + CW, y); y += 5; color(INK);
    }
    // Tabella con una colonna per ogni compilazione (max 6 per blocco)
    function matrix(firstHead, rows, cell, boldLast) {
      for (var c0 = 0; c0 < list.length; c0 += 6) {
        var idx = []; for (var k = c0; k < Math.min(c0 + 6, list.length); k++) idx.push(k);
        var vw = 19, tw = CW - vw * idx.length;
        need(rowH * 2);
        doc.setFillColor(HEAD[0], HEAD[1], HEAD[2]); doc.rect(M, y, CW, rowH, 'F'); font('bold', 8.5); color(MUT);
        doc.text(safe(firstHead), M + 2, y + 4.7);
        idx.forEach(function (k, j) { doc.text(fdate(list[k].completedAt), M + tw + vw * (j + 1) - 1.5, y + 4.7, { align: 'right' }); });
        y += rowH; color(INK);
        rows.forEach(function (row, ri) {
          font('normal', 9);
          var lines = doc.splitTextToSize(safe(row.label), tw - 4);
          var h = Math.max(rowH, lines.length * 4 + 3); need(h);
          var bold = boldLast && ri === rows.length - 1;
          font(bold ? 'bold' : 'normal', 9); doc.text(lines, M + 2, y + 4.7);
          idx.forEach(function (k, j) { doc.text(safe(cell(row, k)), M + tw + vw * (j + 1) - 1.5, y + 4.7, { align: 'right' }); });
          y += h; line();
        });
        y += 3;
      }
    }

    // Intestazione
    font('bold', 17); color(INK); doc.text(safe('Report ' + cfg.test + ' · ' + (code || 'senza codice')), M, y + 5);
    font('normal', 9.5); color(MUT);
    doc.text(safe(cfg.nome + ' · ' + list.length + (list.length === 1 ? ' compilazione' : ' compilazioni')), M, y + 11);
    doc.text('Generato il ' + fdate(new Date().toISOString()), PW - M, y + 4, { align: 'right' });
    y += 15; doc.setDrawColor(ACC[0], ACC[1], ACC[2]); doc.setLineWidth(0.8); doc.line(M, y, PW - M, y); y += 4;

    // Punteggi principali
    section('Punteggi');
    var cols = [42, 34, CW - 76];
    doc.setFillColor(HEAD[0], HEAD[1], HEAD[2]); doc.rect(M, y, CW, rowH, 'F'); font('bold', 8.5); color(MUT);
    doc.text('Data', M + 2, y + 4.7);
    doc.text(safe(cfg.main.label), M + cols[0] + cols[1] - 2, y + 4.7, { align: 'right' });
    doc.text('Interpretazione', M + cols[0] + cols[1] + 2, y + 4.7);
    y += rowH; color(INK);
    list.forEach(function (r, k) {
      var s = scores[k];
      font('normal', 9);
      var lines = doc.splitTextToSize(safe(s ? cfg.interp(s) + (s.stima ? ' [stima da forma ridotta]' : '') : 'Dati incompleti o non validi'), cols[2] - 4);
      var h = Math.max(rowH, lines.length * 4 + 3); need(h);
      doc.text(fdt(r.completedAt), M + 2, y + 4.7);
      font('bold', 10.5); doc.text(s ? fnum(cfg.main.value(s), cfg.main.dec) + (s.stima ? '*' : '') : '—', M + cols[0] + cols[1] - 2, y + 4.8, { align: 'right' });
      font('normal', 9); doc.text(lines, M + cols[0] + cols[1] + 2, y + 4.7);
      y += h; line();
    });

    // Grafico dell'andamento
    var valid = list.map(function (r, k) { return { r: r, s: scores[k] }; }).filter(function (p) { return p.s; });
    if (valid.length > 1) {
      section("Andamento del punteggio (" + cfg.main.label + ")");
      var H = 64; need(H + 8);
      var L = M + 10, R = M + CW - 6, T = y + 3, B = y + H - 10, mn = cfg.main.min, mx = cfg.main.max;
      var yv = function (v) { return B - (B - T) * (v - mn) / (mx - mn); };
      var xv = function (i) { return L + (R - L) * i / (valid.length - 1); };
      if (cfg.bands) {
        var lo = mn;
        cfg.bands.forEach(function (b) { doc.setFillColor(b.color[0], b.color[1], b.color[2]); doc.rect(L, yv(b.max), R - L, yv(lo) - yv(b.max), 'F'); lo = b.max; });
      } else { doc.setFillColor(247, 249, 250); doc.rect(L, T, R - L, B - T, 'F'); }
      font('normal', 7.5); color(MUT);
      cfg.main.ticks.forEach(function (v) {
        doc.setDrawColor(225, 230, 233); doc.setLineWidth(0.15); doc.line(L, yv(v), R, yv(v));
        doc.text(fnum(v, Number.isInteger(v) ? 0 : 1), L - 2, yv(v) + 1, { align: 'right' });
      });
      if (cfg.cutoff) {
        doc.setDrawColor(181, 100, 28); doc.setLineWidth(0.35); doc.setLineDashPattern([1.2, 1], 0);
        doc.line(L, yv(cfg.cutoff.value), R, yv(cfg.cutoff.value)); doc.setLineDashPattern([], 0);
        doc.setTextColor(181, 100, 28); doc.text(safe(cfg.cutoff.label), L + 1.5, yv(cfg.cutoff.value) - 1.2);
      }
      doc.setDrawColor(ACC[0], ACC[1], ACC[2]); doc.setLineWidth(0.6);
      var pts = valid.map(function (p, i) { return [xv(i), yv(cfg.main.value(p.s)), p]; });
      for (var i = 1; i < pts.length; i++) doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      var every = Math.ceil(pts.length / 10);
      pts.forEach(function (p, i) {
        doc.setFillColor(ACC[0], ACC[1], ACC[2]); doc.circle(p[0], p[1], 1.2, 'F');
        font('bold', 8); color(INK); doc.text(fnum(cfg.main.value(p[2].s), cfg.main.dec), p[0], p[1] - 2.5, { align: 'center' });
        if (i % every === 0 || i === pts.length - 1) {
          font('normal', 7); color(MUT);
          doc.text(fdate(p[2].r.completedAt), p[0], B + 5, { align: i === 0 ? 'left' : i === pts.length - 1 ? 'right' : 'center' });
        }
      });
      y += H; color(INK);
    }

    // Sottoscale / componenti / fattori nel tempo
    (cfg.groups || []).forEach(function (g) {
      section(g.title);
      matrix('', g.rows, function (row, k) { return scores[k] ? fnum(row.value(scores[k]), row.dec) : '—'; }, false);
      if (g.note) { font('normal', 8); color(MUT); var l = doc.splitTextToSize(safe(g.note), CW); need(l.length * 3.6 + 2); doc.text(l, M, y); y += l.length * 3.6 + 2; color(INK); }
    });

    // Risposte item per item
    var it = cfg.items(list);
    section(it.title);
    matrix('Item', it.rows, function (row, k) { return row.value(list[k]); }, !!it.boldLast);

    // Note del clinico
    var notes = list.filter(function (r) { return r.note && String(r.note).trim(); });
    if (notes.length) {
      section('Note del clinico');
      notes.forEach(function (r) {
        font('bold', 9); var head = fdt(r.completedAt); need(10); doc.text(head, M, y + 2); y += 5;
        font('normal', 9.5); var l = doc.splitTextToSize(safe(r.note), CW); need(l.length * 4.2 + 2); doc.text(l, M, y + 1); y += l.length * 4.2 + 3;
      });
    }

    // Legenda e riferimenti
    y += 2; font('normal', 8); color(MUT);
    [scores.some(function (s) { return s && s.stima; }) ? '* Valore STIMATO da forma ridotta del questionario, con conversione lineare sul punteggio della forma completa (da confermare su un campione indipendente). Le voci non somministrate sono indicate con -; sottoscale e componenti non sono calcolabili.' : '', cfg.legend, cfg.refs].filter(Boolean).forEach(function (t) {
      var l = doc.splitTextToSize(safe(t), CW); need(l.length * 3.6 + 2); doc.text(l, M, y); y += l.length * 3.6 + 2.5;
    });

    // Piè di pagina
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p); font('normal', 7.5); color(MUT); doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.2);
      doc.line(M, PH - M, PW - M, PH - M);
      doc.text(safe(cfg.test + ' · ' + (code || 'senza codice') + ' · Documento a uso clinico'), M, PH - M + 4);
      doc.text('Pagina ' + p + ' di ' + n, PW - M, PH - M + 4, { align: 'right' });
    }
    return doc;
  }

  // Finestra con le azioni sul PDF (condividi / scarica / anteprima)
  function sheet(html) {
    var old = document.getElementById('storico-sheet'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'storico-sheet';
    w.setAttribute('style', 'position:fixed;inset:0;background:rgba(10,20,25,.45);z-index:99;display:flex;align-items:flex-end;justify-content:center;padding:12px');
    w.innerHTML = '<div style="background:var(--card,#fff);color:var(--ink,#14212b);border-radius:18px;padding:18px 16px;width:100%;max-width:520px;margin-bottom:max(12px,env(safe-area-inset-bottom))">' + html + '</div>';
    w.addEventListener('click', function (e) { if (e.target === w || e.target.dataset.close !== undefined) w.remove(); });
    document.body.appendChild(w);
    return w;
  }
  function download(name, blob) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  function open(cfg, records, code) {
    var list = records.slice().sort(function (a, b) { return String(a.completedAt).localeCompare(String(b.completedAt)); });
    var blob;
    try { blob = build(cfg, list, code).output('blob'); }
    catch (e) { alert('Impossibile generare il PDF: ' + e.message); return; }
    var name = 'Report_' + cfg.fileTag + '_' + fileSafe(code || 'senza_codice') + '_' + day() + '.pdf';
    var file = new File([blob], name, { type: 'application/pdf' });
    var canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    var w = sheet(
      '<div style="font-weight:700;font-size:1.1rem">Report PDF pronto</div>' +
      '<div style="color:var(--mute,#586873);font-size:.85rem;margin:4px 0 10px">' + name.replace(/[<>&]/g, '') + ' · ' + list.length + (list.length === 1 ? ' compilazione' : ' compilazioni') + '</div>' +
      (canShare ? '<button class="btn primary" id="st-share">Condividi PDF</button>' : '') +
      '<button class="btn' + (canShare ? '' : ' primary') + '" id="st-dl">Scarica PDF</button>' +
      '<button class="btn" id="st-open">Apri anteprima</button>' +
      '<button class="link" data-close>Chiudi</button>');
    if (canShare) w.querySelector('#st-share').onclick = function () {
      navigator.share({ files: [file], title: name }).catch(function (e) { if (e && e.name !== 'AbortError') download(name, blob); });
    };
    w.querySelector('#st-dl').onclick = function () { download(name, blob); };
    w.querySelector('#st-open').onclick = function () { var u = URL.createObjectURL(blob); window.open(u, '_blank'); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); };
  }

  // Raggruppa le compilazioni per codice paziente (maiuscolo, senza spazi ai lati)
  function sameCode(records, code) { var c = normCode(code); return records.filter(function (r) { return normCode(r.code) === c; }); }
  function codes(records) {
    var seen = {}, out = [];
    records.forEach(function (r) { var c = normCode(r.code); if (!seen[c]) { seen[c] = 1; out.push(c); } });
    return out.sort(function (a, b) { return a.localeCompare(b, 'it', { numeric: true }); });
  }

  root.Storico = { open: open, build: build, sameCode: sameCode, codes: codes, normCode: normCode, fnum: fnum };
})(typeof window !== 'undefined' ? window : globalThis);
