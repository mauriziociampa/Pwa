/* Modulo SHI – Sleep Hygiene Index (13 item, 0–4; totale 0–52) */
registerTest({
  id: 'shi',
  name: 'SHI',
  fullName: 'Sleep Hygiene Index',
  fileTypes: ['shi-risposte'],
  versions: [1],
  items: Array.from({ length: 13 }, (_, i) => ({ key: `i${i + 1}`, label: `Item ${i + 1}` })),
  scores: [
    { key: 'totale', label: 'Punteggio totale', decimals: 0 },
    { key: 'attivazione', label: 'Attivazione al momento di coricarsi (item 7, 8, 9, 12, 13)', decimals: 0 },
    { key: 'routine', label: 'Regolarità delle routine (item 2, 3, 5)', decimals: 0 },
    { key: 'ambiente', label: 'Ambiente di sonno (item 10, 11)', decimals: 0 },
    { key: 'comportamenti', label: 'Comportamenti che disturbano il sonno (item 1, 4, 6)', decimals: 0 },
  ],
  range: [0, 52],
  higherIsWorse: true,
  bands: [
    { max: 26, label: 'Buona igiene del sonno (fascia indicativa: fino a 26)' },
    { max: 34, label: 'Igiene del sonno intermedia (fascia indicativa: 27–34)' },
    { max: 52, label: 'Scarsa igiene del sonno (fascia indicativa: 35 o più)' },
  ],
  fattori: { attivazione: [7, 8, 9, 12, 13], routine: [2, 3, 5], ambiente: [10, 11], comportamenti: [1, 4, 6] },
  parse(record) {
    const a = record.answers;
    if (!Array.isArray(a) || a.length !== 13) throw new Error('SHI: attese 13 risposte');
    const raw = {};
    a.forEach((v, i) => { raw[`i${i + 1}`] = checkInt(v, 0, 4, `SHI item ${i + 1}`); });
    return raw;
  },
  score(raw) {
    const scores = { totale: this.items.reduce((s, it) => s + raw[it.key], 0) };
    for (const [k, nums] of Object.entries(this.fattori)) scores[k] = nums.reduce((s, n) => s + raw[`i${n}`], 0);
    const freq = this.items.filter(it => raw[it.key] >= 3).map(it => it.key.slice(1));
    return { scores, category: this.bands.find(b => scores.totale <= b.max).label, notes: freq.length ? [`Item riferiti «frequentemente» o «sempre»: ${freq.join(', ')}`] : [] };
  },
  reference: 'Somma dei 13 item da 0 (mai) a 4 (sempre): 0–52; più alto = peggiore igiene del sonno. Testi e fattori della validazione italiana (Bacaro, Curati & Baglioni, 2022). Le fasce fino a 26 / 27–34 / 35 o più sono indicative (Mastin et al., 2006): per la versione italiana non è proposto un cut-off.',
});
