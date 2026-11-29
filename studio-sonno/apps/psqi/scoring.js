/* PSQI – calcolo del punteggio (Buysse et al., 1989).
   Questo file viene caricato SOLO dopo lo sblocco dell'area clinico:
   la modalità paziente non lo carica mai. */
(function (root) {
  'use strict';

  var CUTOFF = 5; // punteggio globale > 5 = qualità del sonno scadente (Buysse et al., 1989)
  var KEYS5 = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  var NOMI = [
    'Qualità soggettiva del sonno',
    'Latenza del sonno',
    'Durata del sonno',
    'Efficienza abituale del sonno',
    'Disturbi del sonno',
    'Uso di farmaci ipnotici',
    'Disfunzioni diurne'
  ];

  // Fattori secondo Cole et al. (2006), Sleep 29:112-116 (composizione verificata sulla Tabella 3 di Curcio et al., 2013)
  var FATTORI = [
    { id: 'F1', nome: 'Qualità percepita del sonno', comp: [1, 2, 6] },
    { id: 'F2', nome: 'Efficienza del sonno', comp: [3, 4] },
    { id: 'F3', nome: 'Disturbi diurni', comp: [5, 7] }
  ];

  function toMin(t) {
    if (!/^\d{1,2}:\d{2}$/.test(t || '')) return null;
    var p = t.split(':').map(Number);
    return p[0] * 60 + p[1];
  }
  function isFr(v) { return v === 0 || v === 1 || v === 2 || v === 3; }
  function isNum(v, max) { return typeof v === 'number' && isFinite(v) && v >= 0 && v <= max; }
  function r1(x) { return Math.round(x * 10) / 10; }

  // Risposte complete e valide: item 1-9 (l'item 5j vale 0 se non ci sono altri problemi)
  function valid(a) {
    if (!a || typeof a !== 'object') return false;
    if (toMin(a.q1) === null || toMin(a.q3) === null) return false;
    if (!isNum(a.q2, 600) || !isNum(a.q4, 24)) return false;
    for (var i = 0; i < KEYS5.length; i++) if (!isFr(a['q5' + KEYS5[i]])) return false;
    return isFr(a.q6) && isFr(a.q7) && isFr(a.q8) && isFr(a.q9);
  }

  // Restituisce null se le risposte non sono complete e valide
  function score(a) {
    if (!valid(a)) return null;
    var flags = [], p = [], d = [];

    // C1 – qualità soggettiva (item 6)
    p[0] = a.q6; d[0] = '';

    // C2 – latenza (item 2 + item 5a)
    var l = a.q2 <= 15 ? 0 : a.q2 <= 30 ? 1 : a.q2 <= 60 ? 2 : 3;
    var s2 = l + a.q5a;
    p[1] = s2 === 0 ? 0 : s2 <= 2 ? 1 : s2 <= 4 ? 2 : 3;
    d[1] = a.q2 + ' min · item 5a = ' + a.q5a;

    // C3 – durata (item 4)
    p[2] = a.q4 > 7 ? 0 : a.q4 >= 6 ? 1 : a.q4 >= 5 ? 2 : 3;
    d[2] = r1(a.q4) + ' ore';

    // C4 – efficienza abituale = ore di sonno / ore a letto × 100 (item 1, 3, 4)
    var t1 = toMin(a.q1), t3 = toMin(a.q3), tib = t3 - t1;
    if (tib <= 0) tib += 1440;
    if (t1 === t3) flags.push('Ora di coricarsi e di alzata coincidono: tempo a letto assunto pari a 24 ore, da verificare.');
    var eff = (a.q4 * 60) / tib * 100;
    p[3] = eff >= 85 ? 0 : eff >= 75 ? 1 : eff >= 65 ? 2 : 3;
    d[3] = 'a letto ' + r1(tib / 60) + ' h · efficienza ' + r1(eff) + '%';
    if (eff > 100) flags.push('Efficienza superiore al 100%: le ore di sonno dichiarate superano il tempo a letto, da verificare con il paziente.');

    // C5 – disturbi (somma item 5b-5j)
    var sum5 = 0;
    for (var i = 1; i < KEYS5.length; i++) sum5 += a['q5' + KEYS5[i]];
    p[4] = sum5 === 0 ? 0 : sum5 <= 9 ? 1 : sum5 <= 18 ? 2 : 3;
    d[4] = 'somma 5b–5j = ' + sum5;

    // C6 – farmaci (item 7)
    p[5] = a.q7; d[5] = '';

    // C7 – disfunzioni diurne (item 8 + item 9)
    var s7 = a.q8 + a.q9;
    p[6] = s7 === 0 ? 0 : s7 <= 2 ? 1 : s7 <= 4 ? 2 : 3;
    d[6] = 'item 8 = ' + a.q8 + ' · item 9 = ' + a.q9;

    var totale = 0, componenti = [];
    for (var k = 0; k < 7; k++) {
      totale += p[k];
      componenti.push({ id: 'C' + (k + 1), nome: NOMI[k], punti: p[k], dettaglio: d[k] });
    }
    // Modello a 3 fattori (Cole et al., 2006), somma di componenti: F1 = C1+C2+C6, F2 = C3+C4, F3 = C5+C7
    var fattori = FATTORI.map(function (f) {
      var pt = 0;
      f.comp.forEach(function (n) { pt += p[n - 1]; });
      return { id: f.id, nome: f.nome, componenti: f.comp.map(function (n) { return 'C' + n; }), punti: pt, max: f.comp.length * 3 };
    });
    return { totale: totale, cutoff: CUTOFF, oltreCutoff: totale > CUTOFF, componenti: componenti, fattori: fattori, flags: flags };
  }


  // ---- Forma ridotta: 8 domande su 14 (1, 2, 3, 4, 5a, 7, 8, 9) = componenti C2, C3, C4, C6, C7 ----
  // Componenti scelte su un campione clinico di circa 150 pazienti (r con il globale completo ≥ 0,95, validazione incrociata).
  // Conversione lineare: globale stimato = pendenza × somma delle 5 componenti + intercetta. Da confermare su un campione indipendente.
  var CONV = { a: 1.107, b: 2.697 };
  var RID_KEYS = ['q1', 'q2', 'q3', 'q4', 'q5a', 'q7', 'q8', 'q9'];
  function validR(a, forma) {
    if (forma !== 'ridotta') return valid(a);
    if (!a || typeof a !== 'object') return false;
    if (toMin(a.q1) === null || toMin(a.q3) === null) return false;
    if (!isNum(a.q2, 600) || !isNum(a.q4, 24)) return false;
    return isFr(a.q5a) && isFr(a.q7) && isFr(a.q8) && isFr(a.q9);
  }
  // componenti calcolabili con la forma ridotta: C2, C3, C4, C6, C7 (stessi criteri di score)
  function compR(a) {
    var flags = [], p = {}, d = {};
    var l = a.q2 <= 15 ? 0 : a.q2 <= 30 ? 1 : a.q2 <= 60 ? 2 : 3, s2 = l + a.q5a;
    p[1] = s2 === 0 ? 0 : s2 <= 2 ? 1 : s2 <= 4 ? 2 : 3; d[1] = a.q2 + ' min · item 5a = ' + a.q5a;
    p[2] = a.q4 > 7 ? 0 : a.q4 >= 6 ? 1 : a.q4 >= 5 ? 2 : 3; d[2] = r1(a.q4) + ' ore';
    var t1 = toMin(a.q1), t3 = toMin(a.q3), tib = t3 - t1; if (tib <= 0) tib += 1440;
    if (t1 === t3) flags.push('Ora di coricarsi e di alzata coincidono: tempo a letto assunto pari a 24 ore, da verificare.');
    var eff = (a.q4 * 60) / tib * 100;
    p[3] = eff >= 85 ? 0 : eff >= 75 ? 1 : eff >= 65 ? 2 : 3; d[3] = 'a letto ' + r1(tib / 60) + ' h · efficienza ' + r1(eff) + '%';
    if (eff > 100) flags.push('Efficienza superiore al 100%: le ore di sonno dichiarate superano il tempo a letto, da verificare con il paziente.');
    p[5] = a.q7; d[5] = '';
    var s7 = a.q8 + a.q9; p[6] = s7 === 0 ? 0 : s7 <= 2 ? 1 : s7 <= 4 ? 2 : 3; d[6] = 'item 8 = ' + a.q8 + ' · item 9 = ' + a.q9;
    return { p: p, d: d, flags: flags, somma: p[1] + p[2] + p[3] + p[5] + p[6] };
  }
  function stimaDa(somma) { return Math.round(Math.min(21, Math.max(0, CONV.a * somma + CONV.b))); }
  function scoreRec(r) {
    if (r.forma !== 'ridotta') return score(r.answers);
    if (!validR(r.answers, 'ridotta')) return null;
    var c = compR(r.answers), t = stimaDa(c.somma);
    return {
      totale: t, cutoff: CUTOFF, oltreCutoff: t > CUTOFF, stima: true, somma: c.somma, flags: c.flags,
      componenti: NOMI.map(function (n, k) { return { id: 'C' + (k + 1), nome: n, punti: c.p[k] === undefined ? null : c.p[k], dettaglio: c.d[k] || '' }; }),
      fattori: FATTORI.map(function (f) { return { id: f.id, nome: f.nome, componenti: f.comp.map(function (n) { return 'C' + n; }), punti: null, max: f.comp.length * 3 }; })
    };
  }
  function confronto(r) {   // solo per compilazioni complete
    if (r.forma === 'ridotta') return null;
    var s = score(r.answers); if (!s) return null;
    var c = compR(r.answers), st = stimaDa(c.somma);
    return { somma: c.somma, stima: st, completo: s.totale, diff: st - s.totale, stessoCutoff: (st > CUTOFF) === s.oltreCutoff };
  }

  var api = { score: score, scoreRec: scoreRec, confronto: confronto, validR: validR, valid: valid, CUTOFF: CUTOFF, NOMI: NOMI };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PSQI = api;
})(typeof window !== 'undefined' ? window : globalThis);
