/* Modulo Anamnesi – Scheda di anamnesi per l'insonnia (PWA «Anamnesi», solo clinico)
   Importa le variabili strutturate della scheda (sì/no, scelte, numeri, orari).
   I testi liberi e i dati identificativi non arrivano nell'Archivio: il file
   esportato dalla PWA contiene solo il codice paziente. */
(function () {
  const SINO = [
    ['turni', 'A Lavoro a turni'],
    ['b1', 'B1 Difficoltà di addormentamento'], ['b2', 'B2 Risvegli frequenti o prolungati'], ['b3', 'B3 Risvegli precoci'],
    ['b4', 'B4 Sonno non ristoratore'], ['b5', 'B5 Sonnolenza diurna e colpi di sonno'], ['b6', 'B6 Bisogno di dormire > 10 ore'],
    ['b7', 'B7 Russamento forte'], ['b8', 'B8 Smette di respirare'], ['b9', 'B9 Bocca secca o mal di testa al risveglio'],
    ['b10', 'B10 Incubi o sogni angoscianti'], ['b11', 'B11 Sonnambulismo, bruxismo ecc.'], ['b12', 'B12 Gambe senza riposo'],
    ['b13', 'B13 Movimento periodico degli arti'],
    ['h32', 'H32 Dorme con un’altra persona'], ['h33', 'H33 Materasso confortevole'], ['h34', 'H34 Camera silenziosa'],
    ['h35', 'H35 Dorme al buio'], ['h36', 'H36 TV/pc/cellulare in camera o a letto'], ['h37', 'H37 Usa la camera per studio/lavoro'],
    ['m49', 'M49 Psicoterapia/psichiatra attuale'], ['m50', 'M50 Psicoterapia/psichiatra in passato'],
  ];
  const MULTI = [
    ['motivi', 'B2-3bis Motivo risvegli', ['Rumore', 'Bagno', 'Dolore', 'Bambini', 'Spontaneo', 'Altro']],
    ['e20', 'E20 Familiarità', ['Padre', 'Madre', 'Fratello', 'Sorella', 'Figlia/o', 'Coniuge', 'Altri']],
  ];
  const NUM = [
    ['eta', 'A Età', 0, 120], ['d14', 'D14 Preoccupazione per l’insonnia (1–10)', 1, 10],
    ['f27', 'F27 Sonnellini diurni /sett.', 0, 21],
    ['i39', 'I39 Pasti saltati /sett.', 0, 21], ['i40', 'I40 Cene abbondanti /sett.', 0, 7], ['i41', 'I41 Spuntini dopo cena /sett.', 0, 14],
    ['i42', 'I42 Spuntini notturni /sett.', 0, 14], ['i43n', 'I43 Sport /sett.', 0, 21], ['i44', 'I44 Caffè, tè, cola /gg', 0, 30],
    ['i45', 'I45 Alcolici /gg', 0, 30], ['i45f', 'I45 Fumo /gg', 0, 100], ['peso', 'L47 Peso (kg)', 20, 300], ['altezza', 'L47 Altezza (cm)', 80, 230],
  ];
  const ORE = [
    ['f23_lav', 'F23 Va a letto – lavorativi'], ['f23_lib', 'F23 Va a letto – liberi'],
    ['f24_lav', 'F24 Si mette a dormire – lavorativi'], ['f24_lib', 'F24 Si mette a dormire – liberi'],
    ['f25_lav', 'F25 Risveglio definitivo – lavorativi'], ['f25_lib', 'F25 Risveglio definitivo – liberi'],
    ['f26_lav', 'F26 Si alza – lavorativi'], ['f26_lib', 'F26 Si alza – liberi'],
    ['f28_dalle', 'F28 Sonno necessario – dalle'], ['f28_alle', 'F28 Sonno necessario – alle'],
  ];
  const keyOf = (id, o) => `${id}_${o.replace(/\W+/g, '').toLowerCase()}`;
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const isT = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const dur = (a, b) => { if (!isT(a) || !isT(b)) return null; let d = toMin(b) - toMin(a); if (d <= 0) d += 1440; return d / 60; };

  registerTest({
    id: 'anamnesi',
    name: 'Anamnesi',
    fullName: 'Scheda di anamnesi per l’insonnia',
    fileTypes: ['anamnesi-insonnia'],
    versions: [1],
    items: [
      { key: 'genere', label: 'A Genere' },
      ...SINO.map(([k, l]) => ({ key: k, label: l + ' (1 = sì)' })),
      ...MULTI.flatMap(([id, l, opz]) => opz.map(o => ({ key: keyOf(id, o), label: `${l}: ${o} (1 = sì)` }))),
      { key: 'e18', label: 'E18 Esordio (graduale/improvviso)' },
      ...NUM.map(([k, l]) => ({ key: k, label: l })),
      ...ORE.map(([k, l]) => ({ key: k, label: l })),
    ],
    scores: [
      { key: 'preoccupazione', label: 'Preoccupazione per l’insonnia (1–10)', decimals: 0 },
      { key: 'nSintomi', label: 'N. sintomi riferiti nella sezione B (0–13)', decimals: 0 },
      { key: 'tlLav', label: 'Tempo a letto, giorni lavorativi (h)', decimals: 1 },
      { key: 'tlLib', label: 'Tempo a letto, giorni liberi (h)', decimals: 1 },
      { key: 'sonnoNecessario', label: 'Sonno ritenuto necessario (h)', decimals: 1 },
      { key: 'bmi', label: 'Indice di massa corporea', decimals: 1 },
    ],
    range: [1, 10],
    higherIsWorse: true,
    parse(record) {
      const a = record.answers;
      if (!a || typeof a !== 'object' || Array.isArray(a)) throw new Error('Anamnesi: formato non riconosciuto');
      const raw = {};
      raw.genere = ['F', 'M', 'Altro'].includes(a.genere) ? a.genere : null;
      for (const [k] of SINO) raw[k] = a[k] === 1 || a[k] === 0 ? a[k] : null;
      for (const [id, , opz] of MULTI) {
        const sel = Array.isArray(a[id]) ? a[id] : [];
        const risposto = sel.length > 0 || !!a[id + '_altro'];
        opz.forEach(o => { raw[keyOf(id, o)] = risposto ? (sel.includes(o) ? 1 : 0) : null; });
      }
      raw.e18 = ['Graduale', 'Improvviso'].includes(a.e18) ? a.e18 : null;
      for (const [k, , mn, mx] of NUM) raw[k] = typeof a[k] === 'number' && a[k] >= mn && a[k] <= mx ? a[k] : null;
      for (const [k] of ORE) raw[k] = isT(a[k]) ? a[k] : null;
      return raw;
    },
    score(raw) {
      const b = Array.from({ length: 13 }, (_, i) => raw['b' + (i + 1)]);
      const risposte = b.filter(x => x === 0 || x === 1);
      const bmi = raw.peso && raw.altezza ? raw.peso / ((raw.altezza / 100) ** 2) : null;
      const scores = {
        preoccupazione: raw.d14,
        nSintomi: risposte.length ? b.filter(x => x === 1).length : null,
        tlLav: dur(raw.f23_lav, raw.f26_lav),
        tlLib: dur(raw.f23_lib, raw.f26_lib),
        sonnoNecessario: dur(raw.f28_dalle, raw.f28_alle),
        bmi,
      };
      const sint = ['b1', 'b2', 'b3', 'b4'].filter(k => raw[k] === 1).length;
      const altre = [['b5', 'sonnolenza'], ['b7', 'russamento'], ['b8', 'apnee'], ['b10', 'incubi'], ['b11', 'parasonnie'], ['b12', 'gambe senza riposo'], ['b13', 'movimenti periodici']].filter(([k]) => raw[k] === 1).map(([, l]) => l);
      const category = risposte.length
        ? `${sint ? `${sint} sintom${sint === 1 ? 'o' : 'i'} di insonnia (B1–B4)` : 'Nessun sintomo di insonnia (B1–B4)'}${altre.length ? ' · da approfondire: ' + altre.join(', ') : ''}`
        : 'Sezione B non compilata';
      const notes = [];
      if (raw.d14 === null) notes.push('Preoccupazione (D14) non indicata');
      return { scores, category, notes };
    },
    reference: 'Scheda di anamnesi compilata dal clinico. Nell’Archivio arrivano solo le risposte strutturate (sì/no, scelte, numeri, orari): testi liberi, note e dati identificativi restano nella PWA «Anamnesi». Indici: n. sintomi = risposte «sì» alle voci B1–B13; tempo a letto = dall’ora in cui va a letto (F23) all’ora in cui si alza (F26); sonno necessario = intervallo indicato in F28; indice di massa corporea = peso / altezza².',
  });
})();
