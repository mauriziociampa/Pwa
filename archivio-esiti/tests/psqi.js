/* Modulo PSQI – Pittsburgh Sleep Quality Index (7 componenti 0–3; globale 0–21) */
registerTest({
  id: 'psqi',
  name: 'PSQI',
  fullName: 'Pittsburgh Sleep Quality Index',
  fileTypes: ['psqi-risposte'],
  versions: [1],
  items: [
    { key: 'q1', label: 'Q1 Ora di coricamento' },
    { key: 'q2', label: 'Q2 Latenza (min)' },
    { key: 'q3', label: 'Q3 Ora di alzata' },
    { key: 'q4', label: 'Q4 Ore di sonno effettivo' },
    { key: 'q5a', label: 'Q5a Non addormentarsi entro 30 min' },
    { key: 'q5b', label: 'Q5b Risvegli notturni/precoci' },
    { key: 'q5c', label: 'Q5c Alzarsi per il bagno' },
    { key: 'q5d', label: 'Q5d Difficoltà respiratorie' },
    { key: 'q5e', label: 'Q5e Tosse o russamento' },
    { key: 'q5f', label: 'Q5f Troppo freddo' },
    { key: 'q5g', label: 'Q5g Troppo caldo' },
    { key: 'q5h', label: 'Q5h Brutti sogni' },
    { key: 'q5i', label: 'Q5i Dolore' },
    { key: 'q5jsn', label: 'Q5j Altri motivi (0=no, 1=sì)' },
    { key: 'q5jt', label: 'Q5j Descrizione altri motivi' },
    { key: 'q5j', label: 'Q5j Frequenza altri motivi' },
    { key: 'q6', label: 'Q6 Qualità soggettiva' },
    { key: 'q7', label: 'Q7 Farmaci per dormire' },
    { key: 'q8', label: 'Q8 Difficoltà a restare sveglio' },
    { key: 'q9', label: 'Q9 Mancanza di energia' },
  ],
  scores: [
    { key: 'globale', label: 'Punteggio globale', decimals: 0 },
    { key: 'c1', label: 'C1 Qualità soggettiva', decimals: 0 },
    { key: 'c2', label: 'C2 Latenza', decimals: 0 },
    { key: 'c3', label: 'C3 Durata', decimals: 0 },
    { key: 'c4', label: 'C4 Efficienza abituale', decimals: 0 },
    { key: 'c5', label: 'C5 Disturbi del sonno', decimals: 0 },
    { key: 'c6', label: 'C6 Uso di farmaci', decimals: 0 },
    { key: 'c7', label: 'C7 Disfunzione diurna', decimals: 0 },
    { key: 'oreLetto', label: 'Ore a letto (calcolate)', decimals: 2 },
    { key: 'efficienza', label: 'Efficienza del sonno %', decimals: 1 },
  ],
  range: [0, 21],
  higherIsWorse: true,
  threshold: 5,
  parse(record) {
    const a = record.answers;
    if (!a || typeof a !== 'object' || Array.isArray(a)) throw new Error('PSQI: formato risposte non riconosciuto');
    const raw = {
      q1: checkTime(a.q1, 'PSQI Q1'),
      q2: checkNum(a.q2, 0, 600, 'PSQI Q2'),
      q3: checkTime(a.q3, 'PSQI Q3'),
      q4: checkNum(a.q4, 0, 24, 'PSQI Q4'),
    };
    for (const k of ['q5a', 'q5b', 'q5c', 'q5d', 'q5e', 'q5f', 'q5g', 'q5h', 'q5i']) raw[k] = checkInt(a[k], 0, 3, `PSQI ${k.toUpperCase()}`);
    raw.q5jsn = a.q5jsn === 1 || a.q5jsn === true ? 1 : 0;
    raw.q5jt = raw.q5jsn ? String(a.q5jt ?? '') : '';
    raw.q5j = raw.q5jsn ? checkInt(a.q5j, 0, 3, 'PSQI Q5J') : null;
    for (const k of ['q6', 'q7', 'q8', 'q9']) raw[k] = checkInt(a[k], 0, 3, `PSQI ${k.toUpperCase()}`);
    return raw;
  },
  score(raw) {
    const notes = [];
    const bin3 = (s, cuts) => (s === 0 ? 0 : s <= cuts[0] ? 1 : s <= cuts[1] ? 2 : 3);
    // C1
    const c1 = raw.q6;
    // C2: punteggio Q2 + Q5a
    const q2s = raw.q2 <= 15 ? 0 : raw.q2 <= 30 ? 1 : raw.q2 <= 60 ? 2 : 3;
    const c2 = bin3(q2s + raw.q5a, [2, 4]);
    // C3: durata (Q4)
    const h = raw.q4;
    const c3 = h > 7 ? 0 : h >= 6 ? 1 : h >= 5 ? 2 : 3;
    // C4: efficienza = Q4 / ore a letto (Q3 − Q1)
    const toMin = t => { const [hh, mm] = t.split(':').map(Number); return hh * 60 + mm; };
    let bedMin = toMin(raw.q3) - toMin(raw.q1);
    if (bedMin <= 0) bedMin += 1440;
    const oreLetto = bedMin / 60;
    let eff = (h / oreLetto) * 100;
    if (eff > 100) { notes.push('Ore di sonno superiori al tempo a letto: efficienza limitata al 100%'); eff = 100; }
    const c4 = eff >= 85 ? 0 : eff >= 75 ? 1 : eff >= 65 ? 2 : 3;
    // C5: somma Q5b–Q5j
    const s5 = ['q5b', 'q5c', 'q5d', 'q5e', 'q5f', 'q5g', 'q5h', 'q5i'].reduce((s, k) => s + raw[k], 0) + (raw.q5j || 0);
    const c5 = s5 === 0 ? 0 : s5 <= 9 ? 1 : s5 <= 18 ? 2 : 3;
    // C6, C7
    const c6 = raw.q7;
    const c7 = bin3(raw.q8 + raw.q9, [2, 4]);
    const globale = c1 + c2 + c3 + c4 + c5 + c6 + c7;
    const category = globale > this.threshold ? 'Cattiva qualità del sonno (globale > 5)' : 'Buona qualità del sonno (globale ≤ 5)';
    return { scores: { globale, c1, c2, c3, c4, c5, c6, c7, oreLetto, efficienza: eff }, category, notes };
  },
  reference: 'Sette componenti (0–3) sommate nel punteggio globale (0–21) secondo Buysse et al. (1989). Durata: >7 h = 0, 6–7 h = 1, 5–6 h = 2, <5 h = 3. Efficienza = ore di sonno / ore a letto: ≥85% = 0, 75–84% = 1, 65–74% = 2, <65% = 3. Globale > 5 = cattiva qualità del sonno. Validazione italiana: Curcio et al. (2013).',
});
