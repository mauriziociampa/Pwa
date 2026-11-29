# Diario del sonno – Studio (paziente + area clinico)

Versione completa da usare in studio: un'unica PWA statica che riunisce il **Diario del sonno paziente** e il **Calcolatore clinico** (versione con TST numerico). Le funzioni sono le stesse delle due app separate.

## Sezioni
- **Diario** (paziente): registrazione quotidiana della notte, con i controlli sugli orari (tentativo di dormire dopo l'ingresso a letto; uscita dal letto non prima del risveglio finale).
- **Esporta e archivio** (paziente): CSV dei dati grezzi (download e condivisione), PDF delle risposte, backup JSON (download e condivisione), importazione CSV/JSON per proseguire su un altro dispositivo, elenco delle registrazioni con modifica ed eliminazione. Codice diario casuale di tre lettere.
- **Area clinico** (protetta da PIN): il calcolatore clinico completo:
  - importazione del CSV o del backup JSON ricevuto dal paziente, oppure il nuovo pulsante «Usa il diario di questo dispositivo» quando il diario è stato compilato sullo stesso apparecchio;
  - prescrizione facoltativa (coricamento/alzata) e scostamenti;
  - riepilogo, variabilità (CV), grafici, dettaglio per notte, dati grezzi;
  - report PDF (download e condivisione);
  - «Periodo da analizzare»: Dal/Al e pulsanti per settimana (7 giorni dalla prima notte o lun–dom); riepilogo, report PDF e backup (JSON/CSV, anche un file per ogni settimana) si riferiscono al periodo scelto;
  - «Esporta per l'Archivio Esiti»: file `diario_<codice>_<dal>_<al>.json` (`"tipo": "diario-sonno"`) per il periodo scelto.

Il paziente non vede alcun indicatore calcolato: gli indicatori compaiono solo nell'area clinico.

## PIN
Al primo accesso all'area clinico si sceglie un PIN di almeno 4 cifre; sul dispositivo è conservata solo la sua impronta SHA-256. «Esci dall'area clinico» richiude l'area e rimuove dalla pagina i dati caricati nel calcolatore (le registrazioni del diario non vengono toccate). «Cambia PIN» permette di sceglierne uno nuovo. Il PIN è una protezione pratica, non una cifratura: i dati del diario restano nel browser del dispositivo.

## Versione per il paziente
Ai pazienti si passa il link del **Diario del sonno paziente** (cartella `diario_sonno_paziente_pwa_trasferimento_condivisione`), che non contiene né l'area clinico né il calcolo degli indicatori. Questa versione Studio va pubblicata su un indirizzo diverso, da non comunicare ai pazienti.

## Compatibilità con le versioni precedenti
- Le registrazioni sono salvate con la stessa chiave del diario paziente (`diarioSonno.v1`).
- I file CSV/JSON del vecchio diario e del Convertitore dei diari Excel sono letti come prima, sia dal diario sia dal calcolatore.
- L'Archivio Esiti continua ad accettare il backup JSON del diario, il JSON del Convertitore e il file «Esporta per l'Archivio Esiti».

## Pubblicazione
Caricare su Netlify l'intera cartella (index.html, manifest.webmanifest, service-worker.js, icon.png, icon.svg). Il PIN richiede https (Netlify lo fornisce). Cache del service worker: `diario-sonno-studio-v19`. Dopo l'aggiornamento, ricaricare la pagina; se compare ancora la vecchia versione, chiudere e riaprire la PWA.
