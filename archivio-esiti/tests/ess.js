/* Modulo ESS – Epworth Sleepiness Scale (8 item, 0–3; totale 0–24) */
registerTest({
  id: 'ess',
  name: 'ESS',
  fullName: 'Epworth Sleepiness Scale',
  fileTypes: ['ess-risposte'],
  versions: [1],
  items: 'abcdefgh'.split('').map((l, i) => ({ key: `i${i + 1}`, label: `Item ${l}` })),
  scores: [{ key: 'totale', label: 'Punteggio totale', decimals: 0 }],
  range: [0, 24],
  higherIsWorse: true,
  bands: [
    { max: 10, label: 'Sonnolenza diurna nella norma' },
    { max: 12, label: 'Sonnolenza diurna eccessiva lieve' },
    { max: 15, label: 'Sonnolenza diurna eccessiva moderata' },
    { max: 24, label: 'Sonnolenza diurna eccessiva grave' },
  ],
  parse(record) {
    const a = record.answers;
    if (!Array.isArray(a) || a.length !== 8) throw new Error('ESS: attese 8 risposte');
    const raw = {};
    a.forEach((v, i) => { raw[`i${i + 1}`] = checkInt(v, 0, 3, `ESS item ${i + 1}`); });
    return raw;
  },
  score(raw) {
    const tot = this.items.reduce((s, it) => s + raw[it.key], 0);
    return { scores: { totale: tot }, category: this.bands.find(b => tot <= b.max).label, notes: [] };
  },
  reference: 'Somma degli 8 item (0–24). Interpretazione secondo Johns (1991): 0–10 nella norma; 11–12 sonnolenza eccessiva lieve; 13–15 moderata; 16–24 grave. Testi: Palagini, «Misurare il sonno», p. 100. Validazione italiana: Vignatelli et al. (2003).',
});
