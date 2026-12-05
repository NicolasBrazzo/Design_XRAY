# Da sistemare

Cose notate durante il lavoro, da riprendere più avanti. Non bloccano il passo corrente.

- **Margini `auto`.** Arrivano come misura calcolata (es. 312px) e finiscono fuori scala nelle spaziature. Per riconoscerli servirebbe leggere il valore dichiarato, non quello calcolato.
- **Colori semantici.** Error, success e warning non hanno ancora un ruolo: servirebbero indizi dal contesto (classi `alert`, `badge`, campi `:invalid`), oltre alla tinta.
- **Pila degli sfondi approssimata.** Un elemento sta sopra i suoi antenati nel DOM: gli elementi posizionati altrove (`position: absolute/fixed`), `opacity`, le immagini di sfondo e le sfumature come fondo non entrano nella composizione dei colori semitrasparenti.
- **Siti che mostrano tutta una palette** (tailwindcss.com): famiglie con più colori dei 19 gradini, quindi gradini ripetuti (risolti nel nome con `-2`). Si potrebbero raggruppare le tinte in modo adattivo invece che a fasce fisse.
- **Doppia richiesta in sviluppo.** Con StrictMode la pagina dei risultati manda `POST /api/analyze` due volte: a volte la seconda arriva prima che il server abbia chiuso il browser della prima e riceve `BUSY`. Solo con `npm run dev`, non in produzione.
- **Screenshot del README.** `docs/screenshots/` mostra ancora le tre liste di colori: va rifatto con la sezione Colors.
