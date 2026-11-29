/* ISI – calcolo del punteggio.
   Punteggio totale e fasce: Bastien et al. (2001), Sleep Med 2:297-307; Morin et al. (2011), Sleep 34:601-608.
   Scale a tre fattori: analisi fattoriale confermativa di Castronovo et al. (2016), Neurol Sci 37:1517-1524.
   Questo file viene caricato SOLO dopo lo sblocco dell'area clinico:
   la modalità paziente non lo carica mai.

   Ordine delle risposte (indice 0-6): 1a, 1b, 1c, 2, 3, 4, 5. */
(function (root) {
  'use strict';

  var SOGLIA = 15; // soglia di insonnia clinicamente rilevante (Castronovo et al., 2016)

  var FASCE = [
    { max: 7, nome: 'Assenza di insonnia clinicamente significativa', range: '0–7' },
    { max: 14, nome: 'Insonnia sottosoglia', range: '8–14' },
    { max: 21, nome: 'Insonnia clinica (gravità moderata)', range: '15–21' },
    { max: 28, nome: 'Insonnia clinica (grave)', range: '22–28' }
  ];

  // Scale di Castronovo et al. (2016): somma degli item che saturano sullo stesso fattore.
  // Gravità = 1a+1b+1c; Impatto = 3+4+5; Soddisfazione = 5+2+1a (gli item 1a e 5 saturano su due fattori).
  // Riferimento: campione clinico pre-trattamento CBT-I, n = 272 (Tabella 4); totale 16,96 ± 4,53.
  var SCALE = [
    { key: 'gravita', nome: 'Gravità', items: [0, 1, 2], voci: '1a + 1b + 1c', rif: { m: 6.90, sd: 2.25 } },
    { key: 'impatto', nome: 'Impatto', items: [4, 5, 6], voci: '3 + 4 + 5', rif: { m: 6.96, sd: 2.46 } },
    { key: 'soddisfazione', nome: 'Soddisfazione', items: [6, 3, 0], voci: '5 + 2 + 1a', rif: { m: 7.69, sd: 2.33 } }
  ];
  var RIF_TOTALE = { m: 16.96, sd: 4.53, n: 272 };

  function valid(ans) {
    return Array.isArray(ans) && ans.length === 7 &&
      ans.every(function (v) { return Number.isInteger(v) && v >= 0 && v <= 4; });
  }

  // Restituisce null se le risposte non sono complete e valide
  function score(ans) {
    if (!valid(ans)) return null;
    var totale = ans.reduce(function (a, b) { return a + b; }, 0);
    var i = 0; while (totale > FASCE[i].max) i++;
    return {
      totale: totale,
      fascia: FASCE[i],
      indiceFascia: i,
      soglia: SOGLIA,
      oltreSoglia: totale >= SOGLIA,
      scale: SCALE.map(function (s) {
        var p = 0; s.items.forEach(function (k) { p += ans[k]; });
        return { key: s.key, nome: s.nome, voci: s.voci, punti: p, max: 12, rif: s.rif };
      })
    };
  }


  // ---- Forma ridotta: 5 voci su 7 (1a, 1b, 1c, 4, 5; indici 0-based) ----
  // Voci scelte su un campione clinico di circa 150 pazienti (r con il totale completo ≥ 0,95, validazione incrociata).
  // Conversione lineare: totale stimato = pendenza × somma delle voci mantenute + intercetta. Da confermare su un campione indipendente.
  var FORMA_RIDOTTA = [0, 1, 2, 5, 6];
  var CONV = { a: 1.268, b: 2.803 };
  function validR(ans, forma) {
    if (forma !== 'ridotta') return valid(ans);
    return Array.isArray(ans) && ans.length === 7 && ans.every(function (v, i) {
      return FORMA_RIDOTTA.indexOf(i) >= 0 ? (Number.isInteger(v) && v >= 0 && v <= 4) : v === null;
    });
  }
  function somma(ans) { return FORMA_RIDOTTA.reduce(function (a, i) { return a + ans[i]; }, 0); }
  function stima(ans) { return Math.round(Math.min(28, Math.max(0, CONV.a * somma(ans) + CONV.b))); }
  function fasciaDi(t) { var i = 0; while (t > FASCE[i].max) i++; return i; }
  function scoreRec(r) {
    if (r.forma !== 'ridotta') return score(r.answers);
    if (!validR(r.answers, 'ridotta')) return null;
    var t = stima(r.answers), i = fasciaDi(t);
    return {
      totale: t, fascia: FASCE[i], indiceFascia: i, soglia: SOGLIA, oltreSoglia: t >= SOGLIA, stima: true, somma: somma(r.answers),
      scale: SCALE.map(function (s) { return { key: s.key, nome: s.nome, voci: s.voci, punti: null, max: 12, rif: s.rif }; })
    };
  }
  function confronto(r) {   // solo per compilazioni complete
    if (r.forma === 'ridotta') return null;
    var c = score(r.answers); if (!c) return null;
    var st = stima(r.answers), i = fasciaDi(st);
    return { somma: somma(r.answers), stima: st, completo: c.totale, diff: st - c.totale, fasciaRid: FASCE[i].nome,
      stessaFascia: i === c.indiceFascia, stessaSoglia: (st >= SOGLIA) === c.oltreSoglia };
  }

  var api = { score: score, scoreRec: scoreRec, confronto: confronto, validR: validR, FORMA_RIDOTTA: FORMA_RIDOTTA, valid: valid, FASCE: FASCE, SCALE: SCALE, SOGLIA: SOGLIA, RIF_TOTALE: RIF_TOTALE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ISI = api;
})(typeof window !== 'undefined' ? window : globalThis);
