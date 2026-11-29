/* Modulo DBAS-16 – Dysfunctional Beliefs and Attitudes about Sleep (16 item, 0–10) */
registerTest({
  id: 'dbas16',
  name: 'DBAS-16',
  fullName: 'Dysfunctional Beliefs and Attitudes about Sleep (16 item)',
  fileTypes: ['dbas16-risposte'],
  versions: [1],
  items: Array.from({ length: 16 }, (_, i) => ({ key: `i${i + 1}`, label: `Item ${i + 1}` })),
  scores: [
    { key: 'totale', label: 'Punteggio totale (media item)', decimals: 2 },
    { key: 'conseguenze', label: 'Conseguenze percepite dell\'insonnia', decimals: 2 },
    { key: 'preoccupazione', label: 'Preoccupazione/impotenza sul sonno', decimals: 2 },
    { key: 'aspettative', label: 'Aspettative sul sonno', decimals: 2 },
    { key: 'farmaci', label: 'Farmaci', decimals: 2 },
  ],
  range: [0, 10],
  higherIsWorse: true,
  threshold: 3.8,
  // Sottoscale secondo Morin et al. (2007) – numerazione degli item della versione a 16 item
  subscales: {
    conseguenze: [5, 7, 9, 12, 16],
    preoccupazione: [3, 4, 8, 10, 11, 14],
    aspettative: [1, 2],
    farmaci: [6, 13, 15],
  },
  parse(record) {
    const a = record.answers;
    if (!Array.isArray(a) || a.length !== 16) throw new Error('DBAS-16: attese 16 risposte');
    const raw = {};
    a.forEach((v, i) => { raw[`i${i + 1}`] = checkInt(v, 0, 10, `DBAS-16 item ${i + 1}`); });
    return raw;
  },
  score(raw) {
    const mean = nums => nums.reduce((s, n) => s + raw[`i${n}`], 0) / nums.length;
    const scores = { totale: mean([...Array(16)].map((_, i) => i + 1)) };
    for (const [k, nums] of Object.entries(this.subscales)) scores[k] = mean(nums);
    const category = scores.totale > this.threshold
      ? 'Credenze disfunzionali clinicamente rilevanti (media > 3,8)'
      : 'Credenze entro il range non clinico (media ≤ 3,8)';
    return { scores, category, notes: [] };
  },
  reference: 'Punteggio totale = media dei 16 item (0–10); sottoscale = media degli item corrispondenti (Morin et al., 2007): Conseguenze 5, 7, 9, 12, 16; Preoccupazione/impotenza 3, 4, 8, 10, 11, 14; Aspettative 1, 2; Farmaci 6, 13, 15. Una media > 3,8 è indicativa di credenze disfunzionali associate a insonnia clinicamente significativa (Carney et al., 2010, J Psychosom Res 68:57–65), come nella PWA DBAS-16. Testi italiani: Palagini, «Misurare il sonno».',
});
