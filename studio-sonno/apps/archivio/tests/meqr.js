/* Modulo MEQr – Morningness-Eveningness Questionnaire, versione breve (5 item; totale 4–25)
   Il file del paziente contiene: item 1, 2 e 4 = orario "HH:MM"; item 3 e 5 = indice dell'opzione. */
(function () {
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fascia = (t, fasce, base) => { let m = toMin(t); if (base && m < base * 60) m += 1440; for (const [lim, p] of fasce) if (lim === null || m < toMin(lim)) return p; };
  const F1 = [['6:30', 5], ['7:45', 4], ['9:45', 3], ['11:00', 2], [null, 1]];
  const F2 = [['21:00', 5], ['22:15', 4], ['24:30', 3], ['25:45', 2], [null, 1]];
  const F4 = [['5:00', 1], ['8:00', 5], ['10:00', 4], ['17:00', 3], ['22:00', 2], [null, 1]];
  const P3 = [1, 2, 3, 4], P5 = [6, 4, 2, 0];
  registerTest({
    id: 'meqr',
    name: 'MEQr',
    fullName: 'Morningness-Eveningness Questionnaire, versione breve',
    fileTypes: ['meqr-risposte'],
    versions: [2],
    items: [
      { key: 'q1', label: 'Item 1 Ora di alzata preferita' },
      { key: 'q2', label: 'Item 2 Ora di coricamento preferita' },
      { key: 'q3', label: 'Item 3 Stanchezza al risveglio (0 = molto stanco … 3 = molto riposato)' },
      { key: 'q4', label: 'Item 4 Ora di massima forma' },
      { key: 'q5', label: 'Item 5 Autovalutazione (0 = decisamente mattutino … 3 = decisamente serotino)' },
    ],
    scores: [
      { key: 'totale', label: 'Punteggio totale', decimals: 0 },
      { key: 'p1', label: 'Punti item 1', decimals: 0 }, { key: 'p2', label: 'Punti item 2', decimals: 0 },
      { key: 'p3', label: 'Punti item 3', decimals: 0 }, { key: 'p4', label: 'Punti item 4', decimals: 0 },
      { key: 'p5', label: 'Punti item 5', decimals: 0 },
    ],
    range: [4, 25],
    higherIsWorse: false,
    bands: [
      { max: 10, label: 'Tipo serotino' },
      { max: 18, label: 'Tipo intermedio' },
      { max: 25, label: 'Tipo mattutino' },
    ],
    parse(record) {
      const a = record.answers;
      if (!Array.isArray(a) || a.length !== 5) throw new Error('MEQr: attese 5 risposte');
      return {
        q1: checkTime(a[0], 'MEQr item 1'), q2: checkTime(a[1], 'MEQr item 2'), q3: checkInt(a[2], 0, 3, 'MEQr item 3'),
        q4: checkTime(a[3], 'MEQr item 4'), q5: checkInt(a[4], 0, 3, 'MEQr item 5'),
      };
    },
    score(raw) {
      const p = { p1: fascia(raw.q1, F1, 0), p2: fascia(raw.q2, F2, 12), p3: P3[raw.q3], p4: fascia(raw.q4, F4, 0), p5: P5[raw.q5] };
      const totale = p.p1 + p.p2 + p.p3 + p.p4 + p.p5;
      return { scores: { totale, ...p }, category: this.bands.find(b => totale <= b.max).label, notes: [] };
    },
    reference: 'Somma dei punti dei 5 item (4–25); più alto = maggiore mattutinità. Tipologie secondo i criteri italiani (Natale, 1999; Natale et al., 2006): 4–10 serotino, 11–18 intermedio, 19–25 mattutino. Fasce orarie degli item 1, 2 e 4 dal MEQ di Horne & Östberg (1976). Testi: Palagini, «Misurare il sonno», p. 149.',
  });
})();
