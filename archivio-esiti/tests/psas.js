/* Modulo PSAS – Pre-Sleep Arousal Scale (16 item, 1–5; numerazione del manuale di Palagini:
   item 1–8 cognitivi, item 9–16 somatici) */
registerTest({
  id: 'psas',
  name: 'PSAS',
  fullName: 'Pre-Sleep Arousal Scale',
  fileTypes: ['psas-risposte'],
  versions: [1],
  items: Array.from({ length: 16 }, (_, i) => ({ key: `i${i + 1}`, label: `Item ${i + 1} (${i < 8 ? 'cognitivo' : 'somatico'})` })),
  scores: [
    { key: 'cognitiva', label: 'Sottoscala cognitiva (item 1–8; soglia 20 o più)', decimals: 0 },
    { key: 'somatica', label: 'Sottoscala somatica (item 9–16; soglia 14 o più)', decimals: 0 },
    { key: 'totale', label: 'Totale', decimals: 0 },
  ],
  range: [8, 40],
  higherIsWorse: true,
  threshold: 20,
  parse(record) {
    const a = record.answers;
    if (!Array.isArray(a) || a.length !== 16) throw new Error('PSAS: attese 16 risposte');
    const raw = {};
    a.forEach((v, i) => { raw[`i${i + 1}`] = checkInt(v, 1, 5, `PSAS item ${i + 1}`); });
    return raw;
  },
  score(raw) {
    const sum = (a, b) => { let s = 0; for (let n = a; n <= b; n++) s += raw[`i${n}`]; return s; };
    const scores = { cognitiva: sum(1, 8), somatica: sum(9, 16) };
    scores.totale = scores.cognitiva + scores.somatica;
    const oltre = [scores.cognitiva >= 20 && 'cognitiva', scores.somatica >= 14 && 'somatica'].filter(Boolean);
    return { scores, category: oltre.length ? `Attivazione ${oltre.join(' e ')} clinicamente rilevante` : 'Attivazione cognitiva e somatica sotto le soglie', notes: [] };
  },
  reference: 'Item da 1 (per niente) a 5 (tantissimo). Sottoscala cognitiva = item 1–8, somatica = item 9–16 (8–40 ciascuna), secondo la numerazione del manuale di Palagini (p. 85). Soglie: cognitiva 20 o più, somatica 14 o più (Puzino et al., 2020). Il grafico mostra la sottoscala cognitiva con la sua soglia.',
});
