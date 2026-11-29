/* Modulo Ru-SATED – salute del sonno multidimensionale, versione 4.0 (6 item, 0–4; totale 0–24)
   Ordine degli item come nel modulo originale: 1 Regolarità, 2 Durata, 3 Orario, 4 Efficienza, 5 Vigilanza, 6 Soddisfazione.
   Più alto = migliore salute del sonno. Nessun cut-off validato: la categoria riporta il numero di dimensioni
   favorevoli (risposta Spesso o Sempre), lettura descrittiva. */
(function () {
  const DIM = ['Regolarità', 'Durata (7–9 ore)', 'Orario (metà del sonno 2–4)', 'Efficienza (< 30 min svegli a letto)', 'Vigilanza', 'Soddisfazione'];
  const KEYS = ['ru', 'd', 't', 'e', 'a', 's'];
  registerTest({
    id: 'rusated',
    name: 'Ru-SATED',
    fullName: 'Ru-SATED – salute del sonno multidimensionale (v4.0)',
    fileTypes: ['rusated-risposte'],
    versions: [1],
    items: DIM.map((l, i) => ({ key: KEYS[i], label: `Item ${i + 1} ${l} (0 = Mai … 4 = Sempre)` })),
    scores: [
      { key: 'totale', label: 'Punteggio totale (0–24)', decimals: 0 },
      { key: 'favorevoli', label: 'Dimensioni favorevoli (Spesso/Sempre, 0–6)', decimals: 0 },
    ],
    range: [0, 24],
    higherIsWorse: false,
    parse(record) {
      const a = record.answers;
      if (!Array.isArray(a) || a.length !== 6) throw new Error('Ru-SATED: attese 6 risposte');
      const raw = {};
      a.forEach((v, i) => { raw[KEYS[i]] = checkInt(v, 0, 4, `Ru-SATED item ${i + 1}`); });
      return raw;
    },
    score(raw) {
      const v = KEYS.map(k => raw[k]);
      const totale = v.reduce((s, x) => s + x, 0);
      const favorevoli = v.filter(x => x >= 3).length;
      const sfav = DIM.filter((_, i) => v[i] <= 1).map(d => d.replace(/ \(.*\)$/, ''));
      return {
        scores: { totale, favorevoli },
        category: `${favorevoli}/6 dimensioni favorevoli`,
        notes: sfav.length ? [`Dimensioni sfavorevoli (Mai/Raramente): ${sfav.join(', ')}`] : [],
      };
    },
    reference: 'Ru-SATED v4.0 (Buysse, University of Pittsburgh): 6 item riferiti all\'ultimo mese, risposte 0 (Mai) – 4 (Sempre); totale 0–24, più alto = migliore salute del sonno. Validazione: Kolko Conlon et al., Sleep 2026 (campione rappresentativo USA). Nessun cut-off validato; dimensioni favorevoli = risposta Spesso o Sempre (lettura descrittiva). Testi italiani: traduzione di lavoro, non validata. Uso soggetto a permesso dell\'Università di Pittsburgh.',
  });
})();
