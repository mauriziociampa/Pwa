/* Modulo MSQ – Mini Sleep Questionnaire (10 item, 1–7; totale 10–70) */
registerTest({
  id: 'msq',
  name: 'MSQ',
  fullName: 'Mini Sleep Questionnaire',
  fileTypes: ['msq-risposte'],
  versions: [1],
  items: ['Difficoltà ad addormentarsi', 'Risveglio troppo precoce', 'Uso di ipnotici', 'Addormentarsi durante il giorno', 'Stanchezza al risveglio', 'Russamento', 'Risvegli notturni', 'Mal di testa al risveglio', 'Eccessiva sonnolenza diurna', 'Movimenti eccessivi durante il sonno']
    .map((t, i) => ({ key: `i${i + 1}`, label: `Item ${i + 1} ${t}` })),
  scores: [
    { key: 'totale', label: 'Punteggio totale', decimals: 0 },
    { key: 'sonno', label: 'Sonno (item 1, 2, 3, 7, 10; cut-off > 16)', decimals: 0 },
    { key: 'veglia', label: 'Veglia (item 4, 5, 8, 9; cut-off > 14)', decimals: 0 },
  ],
  range: [10, 70],
  higherIsWorse: true,
  bands: [
    { max: 24, label: 'Buona qualità sonno-veglia (10–24)' },
    { max: 27, label: 'Lievi difficoltà sonno-veglia (25–27)' },
    { max: 30, label: 'Moderate difficoltà sonno-veglia (28–30)' },
    { max: 70, label: 'Gravi difficoltà sonno-veglia (31 o più)' },
  ],
  parse(record) {
    const a = record.answers;
    if (!Array.isArray(a) || a.length !== 10) throw new Error('MSQ: attese 10 risposte');
    const raw = {};
    a.forEach((v, i) => { raw[`i${i + 1}`] = checkInt(v, 1, 7, `MSQ item ${i + 1}`); });
    return raw;
  },
  score(raw) {
    const sum = nums => nums.reduce((s, n) => s + raw[`i${n}`], 0);
    const scores = { totale: sum([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), sonno: sum([1, 2, 3, 7, 10]), veglia: sum([4, 5, 8, 9]) };
    const oltre = [scores.sonno > 16 && 'Sonno', scores.veglia > 14 && 'Veglia'].filter(Boolean);
    const category = this.bands.find(b => scores.totale <= b.max).label + (oltre.length ? ` · ${oltre.join(' e ')} oltre il cut-off` : '');
    return { scores, category, notes: [] };
  },
  reference: 'Somma dei 10 item da 1 (mai) a 7 (sempre): 10–70. Categorie: 10–24 buona qualità; 25–27 lievi, 28–30 moderate, oltre 30 gravi difficoltà. Dimensioni della versione italiana (Natale et al., 2014): Sonno = item 1, 2, 3, 7, 10 (cut-off > 16); Veglia = item 4, 5, 8, 9 (cut-off > 14); item 6 escluso.',
});
