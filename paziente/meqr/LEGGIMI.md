# MEQr · Questionario di mattutinità-serotinità – versione paziente

PWA di **sola compilazione**, da far installare al paziente (gli si passa il link di pubblicazione).

- Il paziente compila il questionario, rivede le proprie compilazioni e invia al clinico il file JSON con le risposte (condivisione o download).
- Non c'è l'area clinico: nella pagina non sono presenti né il calcolo dei punteggi, né le fasce interpretative, né i report. Non è un'area nascosta: il codice non esiste in questa versione.
- Il file prodotto è identico a quello della versione completa (`pwa-meqr`, «Studio») e si importa sia nella versione Studio sia nell'Archivio Esiti.

## Come è generata
Questa cartella è prodotta automaticamente dalla versione Studio con `_strumenti/crea_paziente.py`: le parti dell'area clinico sono delimitate nel codice della versione Studio dai marcatori `@clinico` e vengono eliminate. Per modificare testi o item si corregge la versione Studio e si rigenera questa cartella, così le due versioni restano allineate.

## Pubblicazione
Pubblicare questa cartella su un sito diverso da quello della versione Studio (per esempio un secondo sito Netlify). Il link della versione Studio non va comunicato ai pazienti.
