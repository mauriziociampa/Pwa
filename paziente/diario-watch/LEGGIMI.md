# Diario del sonno – Watch – versione paziente

PWA di **sola compilazione**, da far installare al paziente (gli si passa il link di pubblicazione).

- Il paziente compila il diario del sonno, importa i dati di Apple Watch e invia al clinico il backup JSON (condivisione o download).
- Non c'è l'area clinico: nella pagina non sono presenti né il report clinico, né il confronto diario–Watch, né gli indici settimanali (WISQ, IC, WISQ-c). Non è un'area nascosta: il codice non esiste in questa versione.
- Il file prodotto è identico a quello della versione completa (`diario-watch`, «Studio») e si importa nella versione Studio (Diario Watch).

## Dati Apple Watch
- Sezione **Diario › Dati Apple Watch**: «Aggiorna dal Watch» avvia il Comando Rapido «Esporta sonno» (va installato sull'iPhone del paziente); al rientro «Incolla dati Watch» importa i campioni. In alternativa si possono incollare a mano.
- Il paziente invia al clinico il **backup JSON completo** (Esporta e archivio), che contiene anche i dati del Watch (campo `watch`): si importa nel Diario Watch (versione Studio), dove si trovano il confronto diario–Watch, WISQ, IC e WISQ-c.
- I dati restano sul dispositivo del paziente, con chiavi proprie (`diarioWatch.*`).

## Come è generata
Questa cartella è prodotta automaticamente dalla versione Studio con `_strumenti/crea_paziente.py`: le parti dell'area clinico sono delimitate nel codice della versione Studio dai marcatori `@clinico` e vengono eliminate. Per modificare testi o item si corregge la versione Studio e si rigenera questa cartella, così le due versioni restano allineate.

## Pubblicazione
Pubblicare questa cartella su un sito diverso da quello della versione Studio (per esempio un secondo sito Netlify). Il link della versione Studio non va comunicato ai pazienti.
