/* ============================================================
   Scheda di anamnesi per l'insonnia – struttura della scheda
   Ogni sezione ha un elenco di campi. Tipi:
     text, textarea, num (unita, min, max, step), time, date,
     sino (1 = sì, 0 = no), scelta (opz), multi (opz, con eventuale «Altro»),
     orari (due orari: giorni lavorativi / liberi), dalleAlle (due orari).
   nota: true  → accanto al campo c'è lo spazio per una nota del clinico.
   solo: 'clinico' → campo non mostrato nell'app del paziente.
   idf: true   → dato identificativo (escluso dall'export pseudonimizzato).
   arch: true  → variabile esportata nell'Archivio Esiti.
   ============================================================ */
'use strict';
const SEZIONI = [
  { k: 'A', titolo: 'Anagrafica', campi: [
    { id: 'cognome', label: 'Cognome', tipo: 'text', idf: true },
    { id: 'nome', label: 'Nome', tipo: 'text', idf: true },
    { id: 'genere', label: 'Genere', tipo: 'scelta', opz: ['F', 'M', 'Altro'], arch: true },
    { id: 'eta', label: 'Età', tipo: 'num', unita: 'anni', min: 0, max: 120, step: 1, arch: true },
    { id: 'tel', label: 'Tel', tipo: 'text', idf: true, input: 'tel' },
    { id: 'mail', label: 'Mail', tipo: 'text', idf: true, input: 'email' },
    { id: 'cf', label: 'CF', tipo: 'text', idf: true },
    { id: 'dataNascita', label: 'Data di nascita', tipo: 'date', idf: true },
    { id: 'luogoNascita', label: 'Luogo di nascita', tipo: 'text', idf: true },
    { id: 'residenza', label: 'Indirizzo di residenza (via e civico)', tipo: 'text', idf: true },
    { id: 'localita', label: 'Località', tipo: 'text', idf: true },
    { id: 'provincia', label: 'Provincia (sigla)', tipo: 'text', idf: true },
    { id: 'cap', label: 'CAP', tipo: 'text', idf: true, input: 'text' },
    { id: 'oppTS', label: 'Opposizione all\'invio dei dati al Sistema Tessera Sanitaria', tipo: 'sino', idf: true },
    { id: 'ragioneSociale', label: 'Ragione sociale (se fattura a un\'azienda)', tipo: 'text', idf: true, solo: 'clinico' },
    { id: 'piva', label: 'Partita IVA (se fattura a un\'azienda)', tipo: 'text', idf: true, solo: 'clinico' },
    { id: 'nucleo', label: 'Nucleo famigliare', tipo: 'text' },
    { id: 'conchi', label: 'Con chi vive', tipo: 'text' },
    { id: 'studio', label: 'Titolo di studio', tipo: 'text' },
    { id: 'professione', label: 'Professione', tipo: 'text' },
    { id: 'turni', label: 'Lavoro a turni', tipo: 'sino', arch: true },
    { id: 'turniOrari', label: 'Orari', tipo: 'text' },
  ] },
  { k: 'B', titolo: 'Natura del problema di sonno', campi: [
    { id: 'b1', n: '1', label: 'Difficoltà di addormentamento', tipo: 'sino', nota: true, arch: true },
    { id: 'b2', n: '2', label: 'Risvegli frequenti o prolungati', tipo: 'sino', nota: true, arch: true },
    { id: 'b3', n: '3', label: 'Risvegli precoci', tipo: 'sino', nota: true, arch: true },
    { id: 'motivi', n: '2-3 bis', label: 'Motivi dei risvegli', tipo: 'multi', opz: ['Rumore', 'Bagno', 'Dolore', 'Bambini', 'Spontaneo', 'Altro'], arch: true },
    { id: 'b4', n: '4', label: 'Sonno non ristoratore', tipo: 'sino', nota: true, arch: true },
    { id: 'b5', n: '5', label: 'Sonnolenza diurna e colpi di sonno', tipo: 'sino', nota: true, arch: true },
    { id: 'b6', n: '6', label: 'Bisogno di dormire > 10 ore', tipo: 'sino', nota: true, arch: true },
    { id: 'b7', n: '7', label: 'Russamento forte', tipo: 'sino', nota: true, arch: true },
    { id: 'b8', n: '8', label: 'Smette di respirare', tipo: 'sino', nota: true, arch: true },
    { id: 'b9', n: '9', label: 'Bocca secca o mal di testa al risveglio', tipo: 'sino', nota: true, arch: true },
    { id: 'b10', n: '10', label: 'Frequenti incubi o sogni angoscianti', tipo: 'sino', nota: true, arch: true },
    { id: 'b11', n: '11', label: 'Sonnambulismo, bruxismo ecc.', tipo: 'sino', nota: true, arch: true },
    { id: 'b12', n: '12', label: 'Gambe senza riposo', tipo: 'sino', nota: true, arch: true },
    { id: 'b13', n: '13', label: 'Movimento periodico degli arti', tipo: 'sino', nota: true, arch: true },
  ] },
  { k: 'C', titolo: 'Farmaci e sostanze per dormire', campi: [
    { id: 'farmaci', label: 'Farmaci e sostanze per dormire', tipo: 'textarea', righe: 5 },
  ] },
  { k: 'D', titolo: 'Conseguenze del problema di sonno', campi: [
    { id: 'd14', n: '14', label: 'Quanto è preoccupata/o per la sua insonnia da 1 a 10?', tipo: 'num', unita: '/10', min: 1, max: 10, step: 1, nota: true, arch: true },
    { id: 'd15', n: '15', label: 'Conseguenze (lavoro, vita sociale, familiare o affettiva, umore, attenzione, concentrazione, memoria ecc.)', tipo: 'textarea', righe: 6 },
  ] },
  { k: 'E', titolo: 'Storia dei problemi di sonno', campi: [
    { id: 'e16', n: '16', label: 'Da quanto tempo', tipo: 'text' },
    { id: 'e17', n: '17', label: 'Eventi scatenanti ed esordio', tipo: 'textarea', righe: 5 },
    { id: 'e18', n: '18', label: 'Graduale o improvviso', tipo: 'scelta', opz: ['Graduale', 'Improvviso'], nota: true, arch: true },
    { id: 'e19', n: '19', label: 'Andamento nel tempo', tipo: 'textarea', righe: 3 },
    { id: 'e20', n: '20', label: 'Familiarità', tipo: 'multi', opz: ['Padre', 'Madre', 'Fratello', 'Sorella', 'Figlia/o', 'Coniuge', 'Altri'], arch: true },
    { id: 'e21', n: '21', label: 'Trattamenti non-farmacologici per l’insonnia', tipo: 'textarea', righe: 3 },
    { id: 'e22', n: '22', label: 'Che cosa la spinge adesso a cercare un trattamento psicologico per l’insonnia? Con che obiettivo?', tipo: 'textarea', righe: 4 },
  ] },
  { k: 'F', titolo: 'Abitudini sonno-veglia', campi: [
    { id: 'f23', n: '23', label: 'A che ora solitamente va a letto la sera?', tipo: 'orari', nota: true, arch: true },
    { id: 'f24', n: '24', label: 'A che ora si mette a dormire?', tipo: 'orari', nota: true, arch: true },
    { id: 'f25', n: '25', label: 'A che ora si sveglia definitivamente al mattino?', tipo: 'orari', nota: true, arch: true },
    { id: 'f26', n: '26', label: 'A che ora solitamente si alza al mattino?', tipo: 'orari', nota: true, arch: true },
    { id: 'f27', n: '27', label: 'Frequenza sonnellini diurni', tipo: 'num', unita: '/sett.', min: 0, max: 21, step: 1, arch: true },
    { id: 'f27o', n: '27', label: 'Sonnellini: orario', tipo: 'dalleAlle' },
    { id: 'f28', n: '28', label: 'Per essere efficiente nei giorni di lavoro dovrebbe dormire', tipo: 'dalleAlle', arch: true },
    { id: 'f29', n: '29', label: 'Ci sono circostanze specifiche che alterano il suo sonno (in meglio o in peggio)?', tipo: 'textarea', righe: 3 },
  ] },
  { k: 'G', titolo: 'Analisi funzionale', campi: [
    { id: 'g30', n: '30', label: 'Quali attività svolge prima di andare a letto la sera?', tipo: 'textarea', righe: 6 },
    { id: 'g31', n: '31', label: 'Che cosa fa quando non riesce ad addormentarsi o a riaddormentarsi dopo un risveglio notturno?', tipo: 'textarea', righe: 6 },
  ] },
  { k: 'H', titolo: 'Ambiente della camera da letto', campi: [
    { id: 'h32', n: '32', label: 'Solitamente dorme nel letto con un’altra persona?', tipo: 'sino', nota: true, arch: true },
    { id: 'h33', n: '33', label: 'Il suo materasso è confortevole?', tipo: 'sino', nota: true, arch: true },
    { id: 'h34', n: '34', label: 'La sua camera da letto è silenziosa?', tipo: 'sino', nota: true, arch: true },
    { id: 'h35', n: '35', label: 'Dorme al buio?', tipo: 'sino', nota: true, arch: true },
    { id: 'h36', n: '36', label: 'Guarda la tv, il pc o il cellulare in camera/a letto?', tipo: 'sino', nota: true, arch: true },
    { id: 'h37', n: '37', label: 'Usa la camera per studiare o lavorare?', tipo: 'sino', nota: true, arch: true },
    { id: 'h38', n: '38', label: 'Qual è la temperatura della camera da letto?', tipo: 'text' },
  ] },
  { k: 'I', titolo: 'Abitudini di vita (alimentazione, es. fisico, sostanze)', campi: [
    { id: 'i39', n: '39', label: 'Quanto spesso salta i pasti?', tipo: 'num', unita: '/sett.', min: 0, max: 21, step: 1, nota: true, arch: true },
    { id: 'i40', n: '40', label: 'Frequenza cene abbondanti', tipo: 'num', unita: '/sett.', min: 0, max: 7, step: 1, nota: true, arch: true },
    { id: 'i41', n: '41', label: 'Frequenza spuntini dopo cena', tipo: 'num', unita: '/sett.', min: 0, max: 14, step: 1, nota: true, arch: true },
    { id: 'i42', n: '42', label: 'Frequenza spuntini notturni', tipo: 'num', unita: '/sett.', min: 0, max: 14, step: 1, nota: true, arch: true },
    { id: 'i43', n: '43', label: 'Sport/esercizio fisico', tipo: 'text' },
    { id: 'i43n', n: '43', label: 'Sport: frequenza', tipo: 'num', unita: '/sett.', min: 0, max: 21, step: 1, arch: true },
    { id: 'i43o', n: '43', label: 'Sport: orari', tipo: 'text' },
    { id: 'i44', n: '44', label: 'Caffè, tè, coca cola', tipo: 'num', unita: '/gg.', min: 0, max: 30, step: 1, arch: true },
    { id: 'i44o', n: '44', label: 'Caffè, tè, coca cola: orari', tipo: 'text' },
    { id: 'i45', n: '45', label: 'Alcolici', tipo: 'num', unita: '/gg.', min: 0, max: 30, step: 0.5, arch: true },
    { id: 'i45f', n: '45', label: 'Fumo', tipo: 'num', unita: '/gg.', min: 0, max: 100, step: 1, arch: true },
    { id: 'i45a', n: '45', label: 'H2O / tisane', tipo: 'text' },
    { id: 'i46', n: '46', label: 'Altro', tipo: 'text', nota: true },
  ] },
  { k: 'L', titolo: 'Anamnesi medica / assunzione farmaci', campi: [
    { id: 'l47', n: '47', label: 'Esami del sangue', tipo: 'text' },
    { id: 'peso', n: '47', label: 'Peso', tipo: 'num', unita: 'kg', min: 20, max: 300, step: 0.1, arch: true },
    { id: 'altezza', n: '47', label: 'Altezza', tipo: 'num', unita: 'cm', min: 80, max: 230, step: 1, arch: true },
    { id: 'l48', n: '48', label: 'Problemi medici e farmaci', tipo: 'textarea', righe: 6 },
  ] },
  { k: 'M', titolo: 'Anamnesi psicologica psichiatrica', campi: [
    { id: 'm49', n: '49', label: 'Psicoterapia / psichiatra attuale', tipo: 'sino', nota: true, arch: true },
    { id: 'm50', n: '50', label: 'Psicoterapia / psichiatra in passato', tipo: 'sino', nota: true, arch: true },
    { id: 'm51', n: '51', label: 'Come valuta la sua salute mentale (umore, ansia, relazioni, stress, ecc)?', tipo: 'textarea', righe: 8 },
  ] },
  { k: 'N', titolo: 'Note – modello delle 3P (Spielman)', campi: [
    { id: 'p1', label: 'P.1 Fattori predisponenti (E.20-F-G-H-I-L-M)', tipo: 'textarea', righe: 5 },
    { id: 'p2', label: 'P.2 Fattori precipitanti (E.17-L-M)', tipo: 'textarea', righe: 5 },
    { id: 'p3', label: 'P.3 Fattori perpetuanti (C.14-C.15-E.21-F-G-H-I-L-M)', tipo: 'textarea', righe: 5 },
    { id: 'noteLibere', label: 'Altre note', tipo: 'textarea', righe: 8 },
  ] },
];

/* Elenco «piatto» delle variabili (anche le sottovoci di orari, multi, dalleAlle) */
function variabili() {
  const out = [];
  for (const S of SEZIONI) for (const c of S.campi) {
    const base = { sez: S.k, campo: c };
    if (c.tipo === 'orari') { out.push({ ...base, key: c.id + '_lav', label: `${c.n}. ${c.label} – giorni lavorativi` }, { ...base, key: c.id + '_lib', label: `${c.n}. ${c.label} – giorni liberi` }); }
    else if (c.tipo === 'dalleAlle') { out.push({ ...base, key: c.id + '_dalle', label: `${c.n}. ${c.label} – dalle` }, { ...base, key: c.id + '_alle', label: `${c.n}. ${c.label} – alle` }); }
    else if (c.tipo === 'multi') { c.opz.forEach(o => { const sl = o.replace(/\W+/g, '').toLowerCase(); out.push({ ...base, key: `${c.id}_${sl}${sl === 'altro' ? '_sel' : ''}`, label: `${c.n}. ${c.label} – ${o}`, opz: o }); }); out.push({ ...base, key: c.id + '_altro', label: `${c.n}. ${c.label} – altro (testo)` }); }
    else out.push({ ...base, key: c.id, label: (c.n ? `${c.n}. ` : '') + c.label });
    if (c.nota) out.push({ ...base, key: c.id + '_nota', label: `${c.n ? c.n + '. ' : ''}${c.label} – nota`, nota: true });
  }
  return out;
}
