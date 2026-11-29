/* Modulo ISI – Insomnia Severity Index (7 item, 0–4; totale 0–28) */
registerTest({
  id: 'isi',
  name: 'ISI',
  fullName: 'Insomnia Severity Index',
  fileTypes: ['isi-risposte'],
  versions: [1, 2],
  items: Array.from({ length: 7 }, (_, i) => ({ key: `i${i + 1}`, label: `Item ${i + 1}` })),
  scores: [{ key: 'totale', label: 'Punteggio totale', decimals: 0 }],
  range: [0, 28],
  higherIsWorse: true,
  bands: [ // per grafici e report
    { max: 7, label: 'Assenza di insonnia clinicamente significativa' },
    { max: 14, label: 'Insonnia sottosoglia' },
    { max: 21, label: 'Insonnia clinica di gravità moderata' },
    { max: 28, label: 'Insonnia clinica grave' },
  ],
  parse(record) {
    const a = record.answers;
    if (!Array.isArray(a) || a.length !== 7) throw new Error('ISI: attese 7 risposte');
    const raw = {};
    a.forEach((v, i) => { raw[`i${i + 1}`] = checkInt(v, 0, 4, `ISI item ${i + 1}`); });
    return raw;
  },
  score(raw) {
    const tot = this.items.reduce((s, it) => s + raw[it.key], 0);
    const band = this.bands.find(b => tot <= b.max);
    return { scores: { totale: tot }, category: band.label, notes: [] };
  },
  reference: 'Somma dei 7 item (0–28). Categorie secondo Bastien, Vallières & Morin (2001): 0–7 assenza di insonnia clinicamente significativa; 8–14 sottosoglia; 15–21 moderata; 22–28 grave. Validazione italiana: Castronovo et al. (2016).',
});
