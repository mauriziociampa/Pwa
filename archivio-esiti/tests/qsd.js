/* Modulo QSD – Questionario sui Disturbi del Sonno (SDQ; Violani et al., 2004)
   Nessun punteggio: classificazione I / SC / ND. Le domande 11–17 valgono null se non poste. */
(function () {
  const N = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23a', '23b'];
  const LAB = ['Addormentamento oltre 30 min', 'Risvegli frequenti o veglia > 30 min', 'Risveglio precoce', 'Sonno non ristoratore', 'Difficoltà a restare sveglio di giorno', 'Attacchi di sonno diurni', 'Bisogno eccessivo di dormire', 'Pause respiratorie nel sonno', 'Incubi frequenti', 'Sonnambulismo o comportamenti insoliti',
    'Durata (0 = > 6 mesi, 1 = 1–6 mesi, 2 = < 1 mese)', 'Frequenza (0 = > 3 notti/sett., 1 = 2–3, 2 = qualche giorno)', 'Interferenza con attività/studio/lavoro', 'Effetto su vita sociale/personale/familiare', 'Peggioramento di umore o comportamento', 'Farmaci per il sonno', 'Ne ha parlato con un medico', 'Russamento forte',
    'Ora di addormentamento (giorni lavorativi)', 'Ora di alzata', 'Ore di sonno per notte', 'Sonnellini a settimana', 'Sonno desiderato: dalle', 'Sonno desiderato: alle'];
  const CLASSI = ['ND', 'SC', 'I'];
  registerTest({
    id: 'qsd',
    name: 'QSD',
    fullName: 'Questionario sui Disturbi del Sonno (SDQ)',
    fileTypes: ['qsd-risposte'],
    versions: [1],
    items: N.map((n, i) => ({ key: `q${n}`, label: `Item ${n} ${LAB[i]}${i < 18 && i !== 10 && i !== 11 ? ' (1 = sì)' : ''}` })),
    scores: [
      { key: 'classe', label: 'Classe (0 = ND, 1 = SC, 2 = I)', decimals: 0 },
      { key: 'nAree', label: 'N. aree problematiche oltre l’insonnia (0–5)', decimals: 0 },
    ],
    range: [0, 2],
    higherIsWorse: true,
    parse(record) {
      const a = record.answers;
      if (!Array.isArray(a) || a.length !== 24) throw new Error('QSD: attese 24 risposte');
      const raw = {};
      const qualcosa = a.slice(0, 10).some(v => v === 1);
      a.forEach((v, i) => {
        const k = `q${N[i]}`, lab = `QSD item ${N[i]}`;
        if (i >= 10 && i <= 16 && !qualcosa) { raw[k] = null; return; }
        if (i < 18) raw[k] = i === 10 || i === 11 ? checkInt(v, 0, 2, lab) : checkInt(v, 0, 1, lab);
        else if (i === 20) raw[k] = checkNum(v, 0, 24, lab);
        else if (i === 21) raw[k] = checkNum(v, 0, 21, lab);
        else raw[k] = checkTime(v, lab);
      });
      return raw;
    },
    score(raw) {
      const si = n => raw[`q${n}`] === 1;
      const insonnia = si(1) || si(2) || si(3);
      const criteri = (raw.q11 === 0 || raw.q11 === 1) && (raw.q12 === 0 || raw.q12 === 1) && (si(13) || si(14) || si(15));
      const classe = insonnia ? (criteri ? 2 : 1) : 0;
      const aree = [['sonno non ristoratore', [4]], ['eccessiva sonnolenza', [5, 6, 7]], ['apnee nel sonno', [8]], ['parasonnie', [9, 10]], ['russamento', [18]]]
        .filter(([, items]) => items.some(si)).map(([l]) => l);
      const label = ['Nessun disturbo di insonnia (ND)', 'Disturbi di insonnia senza i criteri di durata e frequenza (SC)', 'Insonnia secondo i criteri DSM-IV e ICSD-R (I)'][classe];
      return { scores: { classe, nAree: aree.length }, category: label + (aree.length ? ` · da approfondire: ${aree.join(', ')}` : ''), notes: [] };
    },
    reference: 'Classificazione secondo Violani et al. (2004): I se è presente almeno un sintomo di insonnia (item 1–3) da più di 1 mese, almeno 2 notti a settimana e con conseguenze negative (item 13–15); SC se i sintomi sono presenti senza tutti i criteri; ND se non ci sono sintomi di insonnia. Aree da approfondire: sonno non ristoratore (4), sonnolenza (5–7), apnee (8), parasonnie (9–10), russamento (18). Testi provvisori in attesa della versione 2013.',
  });
})();
