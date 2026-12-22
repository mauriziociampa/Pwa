# Archivio Esiti

PWA per il clinico: importa i file JSON esportati con le PWA dei questionari (DBAS-16, PSQI, ISI, ESS, FSS, SHI, MEQr, MSQ, PSAS, QSD, Ru-SATED), con la Scheda di anamnesi per l'insonnia e i diari del sonno (dal Calcolatore clinico, dal backup del Diario paziente o dal Convertitore dei diari Excel), calcola lo scoring, organizza le somministrazioni per paziente e timepoint, stampa i report ed esporta in Excel.

## Pubblicazione
Carica l'intera cartella su un hosting HTTPS (es. GitHub Pages, come le altre PWA) e apri `index.html`; da Safari/Chrome usa "Aggiungi a schermata Home" / "Installa". Funziona offline.

I dati restano solo nel browser del dispositivo (IndexedDB): usa **Impostazioni → Scarica backup** regolarmente. Il backup contiene anche i nomi dei pazienti.

## Flusso
1. **Importa**: seleziona uno o più file `*_risposte` JSON. Il paziente viene abbinato dal codice (o creato); il timepoint viene proposto automaticamente (primo libero) e si può cambiare. I file già importati sono riconosciuti e non duplicati.
2. **Pazienti**: scheda per paziente con andamento nel tempo; "Report paziente" stampa o salva in PDF.
3. **Test**: tabella paziente × timepoint, statistiche descrittive, distribuzione per categoria; "Report test" stampa il report aggregato (solo codici); "Report sintetico" stampa in un unico PDF tutti i test con le categorie diagnostiche (n e %) e i dati chiave, per gruppo e per prima somministrazione, timepoint o tutte (`riepilogo.js`).
4. **Esporta**: file .xlsx con fogli Legenda, Pazienti, Long, Wide e uno per test. I nomi non sono mai esportati.

## Aggiungere un nuovo questionario
1. Copia `tests/isi.js` in `tests/<nome>.js` e adatta: `id`, `name`, `fileTypes` (valore del campo `tipo` nei file della nuova PWA), `versions`, `items`, `scores`, `parse()`, `score()`, `reference`, eventuali `bands` o `threshold`.
2. Aggiungi `<script src="tests/<nome>.js"></script>` in `index.html` (prima di `app.js`).
3. Aggiungi `./tests/<nome>.js` all'elenco in `sw.js` e incrementa `VERSION`.

Nessun'altra parte dell'app va modificata: import, report, statistiche ed Excel si adattano da soli.

## Report sintetico
`riepilogo.js` contiene la tabella `SINT`: per ogni test quali indicatori mostrare (categorie, dati numerici chiave, quote di pazienti oltre le soglie). Per aggiungere un test o cambiare gli indicatori basta modificare quella tabella; i test senza voce mostrano categoria e punteggio principale.

## Pannelli trasversali
Letture che combinano più test, in `pannelli/` (registrati con `registerPanel`, vedi `core.js`): compaiono nella scheda paziente, nel report paziente e, se previsto, come foglio in più dell'export Excel.
- `pannelli/ess-fss.js` – **griglia sonnolenza × fatica**: abbina ESS e FSS dello stesso timepoint (o, senza timepoint, entro 7 giorni) e le colloca in quattro quadranti (ESS > 10; FSS-9 ≥ 4), con la traiettoria nel tempo. Foglio Excel `ESS_x_FSS`.

I punteggi vengono sempre ricalcolati dalle risposte grezze: se correggi lo scoring di un modulo, l'archivio si aggiorna di conseguenza.

## Forma ridotta e confronto con la completa (`ridotta.js`)
- **Importazione**: i file delle PWA compilati in forma ridotta (`"forma": "ridotta"`: ISI 5 voci, ESS 5, SHI 9, DBAS-16 10, PSAS 8, PSQI 8 domande) vengono accettati. Il punteggio è una **stima** del punteggio completo (somma delle voci × pendenza + intercetta); le sottoscale non sono calcolabili e restano vuote. Le stime compaiono con la nota «FORMA RIDOTTA».
- **Scheda «Forma ridotta»**: per ogni test calcola, per le somministrazioni complete, ciò che avrebbe dato la forma ridotta con le stesse risposte, e riassume lo scostamento (ridotta − completa): medie, limiti di concordanza 95%, errore assoluto medio, r, concordanza di fascia e di soglia clinica, κ, sensibilità e specificità. Filtro per timepoint, dettaglio per paziente, esportazione Excel (fogli Legenda, Riepilogo, Dettaglio).
- Voci e coefficienti stanno in `RID_SPEC` (in cima a `ridotta.js`); derivano da circa 150 pazienti e **non sono ancora validati su un campione indipendente**: il confronto sui dati dell'archivio serve proprio a verificarli.

## Diario del sonno: indici di regolarità e di qualità settimanale (`tests/diario.js`)
- **BSRI** (dal 15/11/2026): variante comportamentale dello SRI, calcolata sulle coppie di notti consecutive del periodo (punteggi `bsri`, `bsriCoppie`).
- **WISQ** – *Weekly Index of Sleep Quality* (dal 12/12/2026; chiamato WIQS fino al 14/12/2026): indice descrittivo non validato, basato solo sulla SE. Notte buona SE ≥ 85% (2 punti), intermedia 75–84,9% (1 punto), scarsa < 75% (0 punti); penalità progressiva q(q−1)/2 sulle notti problematiche q = scarse + intermedie/3 (zero se q ≤ 1; peso delle intermedie introdotto il 12/12/2026); WISQ = 100 × (punti − penalità) / (2 × notti con SE valida), minimo 0; fasce ≥ 75 buona, 55–74 discreta, < 55 non ottimale. Settimane = blocchi di 7 giorni dalla prima notte del periodo, con almeno 5 notti con SE valida. Punteggi: `wisq` (media delle settimane valide), `wisqMin` (settimana peggiore), `wisqSett` (settimane valide), `notteScarse` (notti con SE < 75%). Il WISQ medio compare anche nel Report sintetico.
- **IC – indice di consecutività** e **WISQ-c – WISQ composito** (dal 21/12/2026). L'IC misura quanto le notti problematiche sono isolate, cioè non consecutive: pesi notte buona 0, intermedia 1/3, scarsa 1; K = somma dei prodotti dei pesi sulle coppie di notti consecutive entrambe valide (una notte mancante interrompe la coppia); IC = 100 × (1 − K / coppie valide), 100 = nessuna notte scarsa o intermedia adiacente a un'altra. WISQ-c = ¾ × WISQ + ¼ × IC. Il peso ¼ è una scelta convenzionale, da validare su dati empirici: la letteratura offre solo un'indicazione indiretta, compatibile con un peso tra ¼ e ⅓, dal rapporto tra le dimensioni dell'effetto della durata delle serie di notti cattive e della frequenza delle notti scarse in Perlis et al. (2014), che però classificano le notti per latenza e WASO e non per SE. IC e WISQ-c si calcolano con almeno 5 notti valide e almeno 3 coppie di notti consecutive valide; altrimenti si legge solo il WISQ. Il WISQ resta l'indice principale: il WISQ-c non è mai inferiore al WISQ e le fasce del WISQ non vi si applicano finché non saranno ricalibrate.
  - Riferimento: Perlis, M., Zee, J., Swinkels, C., Kloss, J., Morgan, K., David, B., & Morales, K. (2014). The incidence and temporal patterning of insomnia: A 2nd study. *Journal of Sleep Research, 23*(5), 499–507. https://doi.org/10.1111/jsr.12150 Punteggi: `ic` (IC medio), `wisqc` (WISQ-c medio), `wisqcMin` (settimana peggiore), `wisqcSett` (settimane con WISQ-c calcolabile); il WISQ-c medio compare anche nel Report sintetico. Versione: `archivio-esiti-v22`.

**Calcolo continuo dell'IC (dal 22/12/2026)**: ogni coppia di notti consecutive appartiene alla settimana della sua seconda notte, quindi l'IC di una settimana comprende anche la coppia di raccordo tra l'ultima notte della settimana precedente e la sua prima notte, se entrambe sono valide (fino a 7 coppie; la prima settimana e quelle dopo una notte mancante iniziale ne hanno al massimo 6). Così le coppie e i K delle settimane sommano a quelli dell'intero diario. La coppia di raccordo sposta l'IC verso il proprio valore: lo alza se è meno problematica della media della settimana, lo abbassa se lo è di più. (archivio-esiti-v22).
