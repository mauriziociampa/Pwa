# PWA · Scheda di anamnesi per l'insonnia – lato paziente

Versione per il **paziente**, da compilare a casa prima della visita. Non ha PIN e non calcola indici. I dati restano solo sul dispositivo finché il paziente non li invia.

## Funzioni
- **Compila**: sezioni A–M della scheda (senza la sezione N dei fattori 3P e senza i campi riservati al clinico, come ragione sociale e partita IVA). Salvataggio automatico come bozza, barra di avanzamento, codice paziente facoltativo, età calcolata dalla data di nascita.
- **Invia al clinico**: condivide un file `.json` (`"tipo": "anamnesi-insonnia-paziente"`) tramite il menu di condivisione del telefono (e-mail, messaggi…); se la condivisione non è disponibile il file viene scaricato.
- **Le mie compilazioni**: elenco delle schede (da inviare / inviata), con invio ripetuto ed eliminazione.

## Uso con la PWA del clinico
Il clinico importa il file con «Importa dal paziente» nella PWA anamnesi clinico: viene creata una nuova scheda.

## Struttura
`schema.js` è una copia di quello della PWA clinico: se si modifica la scheda, aggiornarlo in entrambe. Dopo ogni modifica cambia `VERSION` in `sw.js`.
