# Studio Sonno

App unica per il clinico che raccoglie, sotto un solo indirizzo e un solo PIN:
- **Archivio Esiti** (pazienti, follow-up, report per paziente e per test, export Excel);
- i questionari **DBAS-16, PSQI, ISI, ESS, FSS, SHI, Ru-SATED, MEQr, MSQ, PSAS, QSD** nella versione completa («Studio»: compilazione + area clinico con scoring, storico e report PDF, CSV);
- il **Diario del sonno** con il calcolatore clinico;
- la **Scheda di anamnesi** per l'insonnia.

Le singole app sono le stesse delle versioni Studio, copiate in `apps/<nome>/` senza modificarne le funzioni.

## Accesso
- All'apertura si inserisce il PIN di Studio Sonno (al primo accesso si sceglie, almeno 4 cifre). Il PIN sblocca l'area clinico di tutte le app: i PIN delle singole app non servono più.
- «Blocca» (in alto) richiude l'app; il blocco è automatico dopo 15 minuti di inattività.
- «Cambia PIN» in fondo alla pagina iniziale.

## Far compilare un questionario in studio
Nella pagina iniziale, «Fai compilare» sul questionario: il dispositivo passa in **modalità paziente**. Il paziente vede solo il questionario (niente punteggi, niente storico, niente altre app, nessun codice del paziente precedente). Al termine compare «Restituisca il dispositivo al clinico». Per uscire dalla modalità paziente si tocca «Termina» e si inserisce il PIN. Se l'app viene chiusa o ricaricata durante la compilazione, riparte dalla compilazione, non dall'area clinico.

## Un solo punto di raccolta degli esiti
- Le compilazioni fatte in studio e i file importati nell'area clinico di un test compaiono nell'**Archivio › Importa** (riquadro «compilazioni nei test di Studio Sonno non ancora archiviate» → «Aggiungi all'elenco da importare»), dove si assegna il timepoint come al solito.
- I file ricevuti dai pazienti si possono importare direttamente nell'**Archivio › Importa**: vengono copiati anche nell'area clinico del test corrispondente (storico e report PDF del test).
- Nel Diario del sonno, «Esporta il periodo per l'Archivio» e, nella Scheda di anamnesi, «Esporta per l'Archivio Esiti» inviano i dati direttamente all'Archivio (Importa), senza passare da un file.

## Le versioni paziente restano separate
Ai pazienti si passa il link delle versioni paziente (`*-paziente` e il Diario del sonno paziente), pubblicate su siti diversi. Il link di Studio Sonno non va dato ai pazienti.

## Dati già presenti nelle app installate finora
Studio Sonno è un sito nuovo, quindi non vede i dati delle app installate in precedenza. Per portarli: nell'app vecchia esportare (CSV o backup/JSON) e in Studio Sonno importare nell'app corrispondente oppure nell'Archivio (per l'Archivio: Impostazioni › Ripristina da backup).

## Uso dal computer, senza pubblicare
Studio Sonno si può aprire anche direttamente dalla cartella (doppio clic su `index.html`), consigliato con Chrome. Le app si aprono a tutta pagina, con in alto la barra di Studio Sonno («‹ Home», «Blocca» o, per il paziente, «Termina»). In questo modo i dati restano nel browser di quel computer; aperta dal sito pubblicato, i dati restano nel browser del dispositivo che la usa.

## Pubblicazione e aggiornamento
Pubblicare l'intera cartella (es. un sito Netlify dedicato). Il service worker (`sw.js`) rende l'app utilizzabile offline. La cartella è generata da `_strumenti/crea_studio_sonno.py` a partire dalle versioni Studio presenti in `_VERSIONI ATTUALI`: dopo una modifica a un'app si rigenera Studio Sonno e si ripubblica.
