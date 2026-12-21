# Diario del sonno – Watch

Copia separata della versione Studio del diario del sonno (`studio-sonno/apps/diario`), con l'aggiunta dei dati di Apple Watch.

- I dati sono salvati con chiavi proprie (`diarioWatch.*`): non si mescolano con quelli del diario Studio, anche se pubblicati sullo stesso sito.
- Sezione **Diario › Dati Apple Watch**: «Aggiorna dal Watch» avvia il Comando Rapido «Esporta sonno» (righe `inizio;fine;fase`); al rientro «Incolla dati Watch» importa i campioni. Notti attribuite alla data del risveglio, riposini al giorno in cui avvengono.
- **Area clinico › Confronto con Apple Watch**: TST, SOL, WASO, veglia terminale, SE e SE1 del Watch calcolati nella finestra del diario (tentativo di dormire → uscita dal letto), differenze diario − Watch, fasi, latenza REM, punto medio; grafici a linee e pagina dedicata nel report PDF.
- I dati del Watch viaggiano nel backup JSON completo (campo `watch`).

© 2026 Maurizio Ciampa
