/* Modulo FSS – Fatigue Severity Scale (9 item, 1–7)
   FSS-9 = media dei 9 item (punteggio principale); FSS-8 = media degli item 2–9 (Ottonello et al., 2016);
   FSS-8 ricodificata = somma degli item 2–9 con categorie 1–2→1, 3–5→2, 6–7→3 (8–24, punteggio grezzo Rasch).
   Fasce di riferimento sulla FSS-9 (Johansson et al., 2014): NON validate clinicamente. */
(function () {
  const EPS = 1e-9;
  const BANDE = [
    { max: 4, label: 'Fatica assente (≤ 4,0)' },
    { max: 4.999, label: 'Fatica borderline (> 4,0 e < 5,0)' },
    { max: 7, label: 'Fatica (≥ 5,0)' },
  ];
  registerTest({
    id: 'fss',
    name: 'FSS',
    fullName: 'Fatigue Severity Scale',
    fileTypes: ['fss-risposte'],
    versions: [1],
    items: [
      'Motivazione minore quando affaticato (escluso dalla FSS-8)', 'L\'esercizio procura fatica', 'Facilmente affaticato',
      'Interferisce con il funzionamento fisico', 'Causa frequenti problemi', 'Impedisce un funzionamento fisico sostenuto',
      'Interferisce con doveri e responsabilità', 'Tra i tre sintomi più disabilitanti', 'Interferisce con lavoro, famiglia, vita sociale',
    ].map((l, i) => ({ key: `i${i + 1}`, label: `Item ${i + 1} ${l}` })),
    scores: [
      { key: 'media9', label: 'FSS-9 (media 9 item)', decimals: 2 },
      { key: 'somma9', label: 'FSS-9 somma (9–63)', decimals: 0 },
      { key: 'media8', label: 'FSS-8 (media item 2–9)', decimals: 2 },
      { key: 'ric8', label: 'FSS-8 ricodificata (8–24)', decimals: 0 },
      { key: 'cutoff4', label: 'FSS-9 ≥ 4 (1 = sì)', decimals: 0 },
    ],
    range: [1, 7],
    ticks: 6,
    higherIsWorse: true,
    threshold: 4,
    bands: BANDE,
    parse(record) {
      const a = record.answers;
      if (!Array.isArray(a) || a.length !== 9) throw new Error('FSS: attese 9 risposte');
      const raw = {};
      a.forEach((v, i) => { raw[`i${i + 1}`] = checkInt(v, 1, 7, `FSS item ${i + 1}`); });
      return raw;
    },
    score(raw) {
      const v = this.items.map(it => raw[it.key]);
      const somma9 = v.reduce((s, x) => s + x, 0), media9 = somma9 / 9;
      const it8 = v.slice(1);
      const media8 = it8.reduce((s, x) => s + x, 0) / 8;
      const ric8 = it8.reduce((s, x) => s + (x <= 2 ? 1 : x <= 5 ? 2 : 3), 0);
      const cutoff4 = media9 >= 4 - EPS ? 1 : 0;
      const banda = media9 <= 4 + EPS ? BANDE[0] : media9 < 5 - EPS ? BANDE[1] : BANDE[2];
      return {
        scores: { media9, somma9, media8, ric8, cutoff4 },
        category: `${banda.label} – fascia di riferimento non validata${cutoff4 ? ' · ≥ cut-off 4' : ''}`,
        notes: [],
      };
    },
    reference: 'FSS-9 = media dei 9 item (1–7); più alto = fatica più grave. Cut-off classico ≥ 4 (Krupp et al., 1989; Valko et al., 2008). Fasce di riferimento sulla FSS-9: ≤ 4,0 assenza di fatica; > 4,0 e < 5,0 borderline; ≥ 5,0 fatica (Johansson et al., 2014, riprese da Ottonello et al., 2016): riferimento NON validato clinicamente. FSS-8 = media degli item 2–9 (senza l\'item 1), versione con migliori proprietà nella validazione italiana; FSS-8 ricodificata = somma degli item 2–9 con categorie ridotte a 3 (1–2→1; 3–5→2; 6–7→3), punteggio grezzo del modello di Rasch (8–24), senza conversione in logit. Testi italiani: Ottonello et al., J Rehabil Med 2016;48:597–603.',
  });
})();
