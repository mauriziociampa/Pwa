/* DBAS-16 – calcolo del punteggio.
   Questo file viene caricato SOLO dopo lo sblocco dell'area clinico:
   la modalità paziente non lo carica mai. */
(function (root) {
  'use strict';

  // Sottoscale secondo Morin et al. (2007); numeri = posizione dell'item (1-16)
  var SUB = [
    { key: 'conseguenze', nome: "Conseguenze dell'insonnia", items: [5, 7, 9, 12, 16] },
    { key: 'preoccupazione', nome: 'Preoccupazione / impotenza', items: [3, 4, 8, 10, 11, 14] },
    { key: 'aspettative', nome: 'Aspettative sul sonno', items: [1, 2] },
    { key: 'farmaci', nome: 'Farmaci', items: [6, 13, 15] }
  ];

  // Cut-off sul punteggio medio (indice 0-10): > 3,8 = livello di credenze disfunzionali
  // associato a insonnia clinicamente significativa (Carney et al., 2010,
  // J Psychosom Res 68:57-65, doi:10.1016/j.jpsychores.2009.08.007).
  var CUTOFF = 3.8;

  function valid(ans) {
    return Array.isArray(ans) && ans.length === 16 &&
      ans.every(function (v) { return Number.isInteger(v) && v >= 0 && v <= 10; });
  }

  function mean(arr) {
    return arr.reduce(function (a, b) { return a + b; }, 0) / arr.length;
  }

  // Restituisce null se le risposte non sono complete e valide
  function score(ans) {
    if (!valid(ans)) return null;
    var totale = ans.reduce(function (a, b) { return a + b; }, 0);
    return {
      totale: totale,                 // 0-160
      media: totale / 16,             // 0-10 (punteggio di riferimento del DBAS-16)
      cutoff: CUTOFF,
      oltreCutoff: totale / 16 > CUTOFF,
      sottoscale: SUB.map(function (s) {
        return {
          key: s.key,
          nome: s.nome,
          items: s.items,
          media: mean(s.items.map(function (n) { return ans[n - 1]; }))
        };
      })
    };
  }


  // ---- Forma ridotta: 10 affermazioni su 16 (2, 4, 5, 6, 8, 10, 11, 13, 14, 16; indici 0-based) ----
  // Voci scelte su un campione clinico di circa 150 pazienti (r con la media completa ≥ 0,95, validazione incrociata).
  // Conversione lineare: media stimata = pendenza × somma delle voci mantenute + intercetta. Da confermare su un campione indipendente.
  var FORMA_RIDOTTA = [1, 3, 4, 5, 7, 9, 10, 12, 13, 15];
  var CONV = { a: 0.091, b: 0.557 };
  function validR(ans, forma) {
    if (forma !== 'ridotta') return valid(ans);
    return Array.isArray(ans) && ans.length === 16 && ans.every(function (v, i) {
      return FORMA_RIDOTTA.indexOf(i) >= 0 ? (Number.isInteger(v) && v >= 0 && v <= 10) : v === null;
    });
  }
  function somma(ans) { return FORMA_RIDOTTA.reduce(function (a, i) { return a + ans[i]; }, 0); }
  function stimaMedia(ans) { return Math.min(10, Math.max(0, CONV.a * somma(ans) + CONV.b)); }
  function scoreRec(r) {
    if (r.forma !== 'ridotta') return score(r.answers);
    if (!validR(r.answers, 'ridotta')) return null;
    var m = stimaMedia(r.answers);
    return {
      totale: Math.round(m * 16), media: m, cutoff: CUTOFF, oltreCutoff: m > CUTOFF, stima: true, somma: somma(r.answers),
      sottoscale: SUB.map(function (s) { return { key: s.key, nome: s.nome, items: s.items, media: null }; })
    };
  }
  function confronto(r) {   // solo per compilazioni complete
    if (r.forma === 'ridotta') return null;
    var c = score(r.answers); if (!c) return null;
    var st = stimaMedia(r.answers);
    return { somma: somma(r.answers), stima: st, completo: c.media, diff: st - c.media, stessoCutoff: (st > CUTOFF) === c.oltreCutoff };
  }

  var api = { score: score, scoreRec: scoreRec, confronto: confronto, validR: validR, FORMA_RIDOTTA: FORMA_RIDOTTA, SUB: SUB, valid: valid, CUTOFF: CUTOFF };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DBAS = api;
})(typeof window !== 'undefined' ? window : globalThis);
