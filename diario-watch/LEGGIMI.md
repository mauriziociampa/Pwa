# Diario del sonno – Watch

Copia separata della versione Studio del diario del sonno (`studio-sonno/apps/diario`), con l'aggiunta dei dati di Apple Watch.

- I dati sono salvati con chiavi proprie (`diarioWatch.*`): non si mescolano con quelli del diario Studio, anche se pubblicati sullo stesso sito.
- Sezione **Diario › Dati Apple Watch**: «Aggiorna dal Watch» avvia il Comando Rapido «Esporta sonno» (righe `inizio;fine;fase`); al rientro «Incolla dati Watch» importa i campioni. Notti attribuite alla data del risveglio, riposini al giorno in cui avvengono.
- **Area clinico › Confronto con Apple Watch**: TST, SOL, WASO, veglia terminale, SE e SE1 del Watch calcolati nella finestra del diario (tentativo di dormire → uscita dal letto), differenze diario − Watch, fasi, latenza REM, punto medio; grafici a linee e pagina dedicata nel report PDF.
- I dati del Watch viaggiano nel backup JSON completo (campo `watch`).
- **Area clinico › Qualità settimanale (WISQ e WISQ-c)** (dal 21/12/2026): oltre al WISQ, l'indice di consecutività (IC) e il WISQ composito (WISQ-c = ¾ WISQ + ¼ IC), con le stesse regole del diario clinico v25. IC = 100 × (1 − K / coppie di notti consecutive valide), pesi buona 0, intermedia 1/3, scarsa 1; calcolati con almeno 5 notti valide e 3 coppie. Peso ¼ convenzionale, da validare (Perlis et al., 2014, https://doi.org/10.1111/jsr.12150).
- Versione paziente in `paziente/diario-watch` (dal 21/12/2026), generata con `_strumenti/crea_paziente.py`: solo diario e dati Apple Watch, senza area clinico. Il paziente invia al clinico il backup JSON completo, che contiene anche i dati del Watch e si importa in questa versione.
- Funziona offline: service worker `service-worker.js`, cache `diario-watch-studio-v3` (dal 21/12/2026). A ogni modifica aumentare il numero della cache.
- Copia di lavoro in iCloud: `_VERSIONI ATTUALI/diario-sonno/watch/clinico` (questa versione) e `diario-sonno/watch/paziente`. Per rigenerare la versione paziente: `python3 _strumenti/crea_paziente.py diario-sonno/watch/clinico diario-sonno/watch/paziente` (poi ripristinare il LEGGIMI della versione paziente, che lo script riscrive).

- **Calcolo continuo dell'IC (dal 22/12/2026)**: ogni coppia di notti consecutive appartiene alla settimana della sua seconda notte, quindi l'IC di una settimana comprende anche la coppia di raccordo tra l'ultima notte della settimana precedente e la sua prima notte, se entrambe sono valide (fino a 7 coppie; la prima settimana e quelle dopo una notte mancante iniziale ne hanno al massimo 6). Così le coppie e i K delle settimane sommano a quelli dell'intero diario. La coppia di raccordo sposta l'IC verso il proprio valore: lo alza se è meno problematica della media della settimana, lo abbassa se lo è di più. (cache diario-watch-studio-v2).

- **Grafico settimanale nel report PDF (dal 22/12/2026)**: nella pagina «Qualità settimanale (WISQ e WISQ-c)» del report, sotto la tabella, il grafico a linee dell'andamento settimanale di WISQ (blu), IC (arancione tratteggiato) e WISQ-c (verde acqua) su scala 0–100, con le soglie del WISQ (75 buona, 55 discreta) tratteggiate. Le settimane non valutabili interrompono la linea. Con più di 14 settimane il grafico va in una pagina a sé. (cache diario-watch-studio-v3).

© 2026 Maurizio Ciampa
