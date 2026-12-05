# Design XRAY: checklist per chiudere la prima versione

> Le ultime tappe di [roadmap-prima-versione.md](roadmap-prima-versione.md), divise in passi piccoli. Dal 28 novembre 2026 il codice lo scrive Claude; i punti 1-4 sono fatti e la prima versione è online; restano le voci ancora aperte del punto 5. Dopo: punti 6-10.
>
> **Finito quando:** un link pubblico analizza un URL e mostra le tre palette, lo hai provato sul sito di Futura, il README ha screenshot e limiti.

Ordine consigliato: 1 → 2 → 3 → 4 → 5. Il punto 2 viene prima del design perché senza il punto 2 il link non si può pubblicare, e perché è la parte più difficile.

---

## 1. Spuntare quello che è già fatto (circa 15 minuti)

### Tappa 0: bordi con lati diversi

Il codice lo gestisce già: [borderColors.ts](../engine/src/borderColors.ts) passa a `countColors` i colori dei lati con spessore > 0, e [calculateColors.ts](../engine/src/calculateColors.ts) conta ogni colore distinto una volta per elemento.

- [x] In [colori-bordo-conteggio-grezzo.md](lab/colori-bordo-conteggio-grezzo.md) la regola 3 rimanda al test (niente esempio reale: dal 28 novembre il quaderno non si usa più).
- [x] Test: c'è già, `sides with different colors give one count per distinct color` in `engine/test/borderColors.test.ts` copre la regola 3.
- [x] Spunta la Tappa 0 nella roadmap.

### Tappa 0b: il commit `33f0d57`

- [x] ~~Rispondi a voce~~ (non serve più: l'utente ha capito le basi), senza riaprire il codice:
  - perché in `res.on('close')` serve `res.writableFinished`;
  - perché nel `catch` di `analyzeUrl` il controllo su `signal?.aborted` viene per primo;
  - cosa non copre `checkPublicUrl`, e perché (è l'introduzione al punto 2).
- [x] Spunta la Tappa 0b.

---

## 2. Controllo SSRF dentro il browser *(fatto)*

`page.route` non bastava: una prova ha mostrato che Playwright chiama il gestore solo per il primo URL di una catena di redirect, e Chromium è arrivato a `127.0.0.1` senza controllo. Soluzione adottata: un proxy locale per ogni analisi.

- [x] Lista degli indirizzi interni spostata nel motore: [engine/src/network/addresses.ts](../engine/src/network/addresses.ts) (`isPublicAddress`, `resolveAllowed`). Il server la riusa in [ssrf.js](../server/ssrf.js).
- [x] Proxy [engine/src/network/guardProxy.ts](../engine/src/network/guardProxy.ts): Chromium manda ogni richiesta (redirect, risorse, fetch, WebSocket via `CONNECT`) al proxy, che risolve il nome, controlla gli indirizzi e si collega all'IP controllato. Chiude anche il DNS rebinding.
- [x] `localhost` passa dal proxy (`--proxy-bypass-list=<-loopback>`); WebRTC non può usare UDP fuori dal proxy.
- [x] Nuovo codice `BLOCKED_URL` nel motore: se viene bloccata la pagina stessa (anche dopo un redirect). Una risorsa secondaria bloccata non ferma l'analisi.
- [x] Opzione `isAllowedAddress` di `analyzeUrl`: i test passano una regola che blocca solo `127.0.0.2`.
- [x] Test in [engine/test/guardProxy.test.ts](../engine/test/guardProxy.test.ts): pagina bloccata, redirect bloccato, immagine bloccata, `localhost` bloccato di default, tunnel `CONNECT` rifiutato con 403. 46 test su 46.
- [x] Prova con siti HTTPS veri (example.com, github.com) e con un dominio inesistente.

## 3. Il design della pagina *(fatto)*

- [x] Direzione: grigio neutro da cabina di valutazione colore, nessuna tinta nell'interfaccia. Schibsted Grotesk per l'interfaccia, Spline Sans Mono solo per gli hex.
- [x] Stato vuoto: titolo, spiegazione, campo URL ed esempi.
- [x] Caricamento: tre fasce vuote con una luce che scorre, tempo trascorso, "Most pages take 5 to 20 seconds", pulsante Cancel.
- [x] Errore: titolo e suggerimento per ogni codice; "Try again" solo dove può servire.
- [x] Risultato: la "lastra" con tre fasce proporzionali in cima, poi una griglia di campioni per sezione (hex da copiare, percentuale, conteggio).
- [x] Riga con i limiti noti sotto la lastra.
- [x] Interfaccia e messaggi di server e motore in inglese.
- [x] Provato a 1280 px e a 390 px; `npm run lint` e `npm run build` passano.

## 4. Online

### 4a. Limite di richieste per IP *(fatto)*

- [x] [server/rateLimit.js](../server/rateLimit.js): finestra scorrevole in memoria, 10 analisi per IP ogni 10 minuti (`RATE_LIMIT_MAX` per cambiarlo), risposta `429` con codice `RATE_LIMITED` e `Retry-After`.
- [x] `trust proxy` attivato solo con la variabile `TRUST_PROXY` (impostata a 1 nel Dockerfile).
- [x] Messaggio nella pagina per `RATE_LIMITED`.

### 4b. Express serve anche il client *(fatto)*

- [x] `express.static` su `client/dist`, con percorso basato su `import.meta.dirname`.
- [x] Fallback `/{*path}` verso `index.html` dopo le rotte `/api` (sintassi di Express 5).
- [x] Messaggio `SERVER_DOWN` adatto a chi usa il sito.
- [x] Provato con `curl`: `/results` restituisce l'app, un'API sconosciuta dà 404 in JSON, `localhost` e `169.254.169.254` danno `BLOCKED_URL`, la richiesta oltre il limite dà `429`.

### 4c. Dockerfile *(fatto)*

- [x] [Dockerfile](../Dockerfile) su `mcr.microsoft.com/playwright:v1.65.0-noble`, la stessa versione del pacchetto `playwright`.
- [x] Dipendenze installate a strati, build del client, utente non root `pwuser`.
- [x] [.dockerignore](../.dockerignore).
- [x] Verifica locale: `docker build` e `docker run` funzionano (pagina, blocco di `localhost`, analisi di python.org); Node 26 nell'immagine.

### 4d. Deploy su Railway (lo fa l'utente: serve il suo account)

- [x] Crea un progetto su [railway.com](https://railway.com) → "Deploy from GitHub repo" → scegli `Design_XRAY`. Railway trova il `Dockerfile` da solo.
- [x] Servono le modifiche su GitHub: prima fai commit e push di questo lavoro su `main`.
- [x] In Settings → Networking → "Generate Domain" per avere il link pubblico.
- [x] Memoria: ogni analisi usa 100-200 MB e ne gira al massimo 1 (`MAX_RUNNING_ANALYSES` in [server/index.js](../server/index.js)).
- [x] Verifica dal telefono: un sito vero mostra le tre palette.
- [x] Verifica che vengano rifiutati `http://localhost`, `http://127.0.0.1` e `http://169.254.169.254`.
- [x] Metti il link nel README, al posto di "_coming soon_".

**Fatto quando:** il link funziona da telefono, e un URL verso `http://localhost` viene rifiutato.

---

## 5. Prova vera e chiusura

### 5a. Prova su siti veri

- [x] Analizza il sito di Futura dal link pubblico.
- [x] Analizza altri due siti molto diversi: uno costruito con JavaScript (React o simili) e uno semplice.
- [ ] Annota in [da-sistemare.md](da-sistemare.md) cosa è sbagliato o manca: è il punto di partenza dopo la prima versione.

### 5b. README *(fatto)*

- [x] [README.md](../README.md) in inglese: cosa fa, screenshot, come funziona, protezione SSRF, limiti noti, come si avvia in locale e con Docker, cosa viene dopo.
- [x] Screenshot in [docs/screenshots/](screenshots/).
- [x] Link alla demo (dopo 4d).

### 5c. Documentazione *(fatto)*

- [x] [brief.md](brief.md): stato, struttura delle cartelle, stack, decisioni prese (frontend, hosting, lingua).
- [x] [CLAUDE.md](../CLAUDE.md): stato attuale, hosting, comandi Docker, mappa dei file.
- [x] [roadmap-prima-versione.md](roadmap-prima-versione.md): spuntate le tappe fatte.

### 5d. Portfolio

- [ ] Il progetto entra nel portfolio con il link alla demo e al repo.
- [ ] Una frase su cosa hai imparato (per esempio: separare il motore dall'interfaccia, SSRF e perché `page.route` non basta, deploy di un servizio che fa girare un browser).

---

## 6. Forma, profondità e spazio *(fatto)*

Queste proprietà usano la stessa lettura della pagina ([readElements.ts](../engine/src/readElements.ts): un solo `page.evaluate`, poi una funzione pura per ogni proprietà, colori compresi). Si aggiungono una alla volta, portando ognuna fino al report.

- [x] Radius e spessore dei bordi: contare i valori e ordinare i radius in livelli sm, md, lg e full. [radii.ts](../engine/src/radii.ts), [borderWidths.ts](../engine/src/borderWidths.ts).
- [x] Ombre: separare le ombre multiple e raggruppare quelle simili in livelli di profondità. [shadows.ts](../engine/src/shadows.ts): gli strati invisibili si scartano; ring (solo spread, anche `inset`) e ombre interne stanno fuori dai livelli.
- [x] Spaziature: raccogliere padding, margin e gap maggiori di zero. [spacing.ts](../engine/src/spacing.ts): gap solo su flex e grid.
- [x] Trovare l'unità base: la più grande che spiega almeno l'80% delle spaziature (candidati 8, 6, 5, 4, 2 px, pesati per conteggio).
- [x] Mostrare la scala delle spaziature e segnalare a parte i valori fuori scala.
- [x] Aggiungere i test per ogni proprietà. 78 test su 78.

Provato su tailwindcss.com (base 4px al 96%, 4 livelli di ombra) e python.org (nessuna base: usa valori in `em`), a 1280 e 390 px.

**Fatto quando:** radius, spessori dei bordi, ombre e spaziature hanno ognuno la propria parte nel report.

---

## 7. Variabili CSS e breakpoint *(fatto)*

Gli stili calcolati non contengono né i nomi delle variabili né i breakpoint: si leggono i file CSS.

- [x] Raccogliere i fogli di stile, anche di altri domini: [readStylesheets.ts](../engine/src/readStylesheets.ts) tiene le risposte che Chromium ha già scaricato passando dal proxy SSRF (nessuna richiesta nuova), più i fogli `<style>` e quelli costruiti da JavaScript letti dal CSSOM. Analisi con css-tree in [cssSource.ts](../engine/src/cssSource.ts).
- [x] Estrarre le variabili e collegarle ai valori della pagina: ogni variabile si risolve nel browser come colore, lunghezza e ombra; [tokenNames.ts](../engine/src/tokenNames.ts) le collega a colori, radius, spessori, spaziature e ombre. A parità di valore vince la variabile più usata con `var()`; per le lunghezze il nome deve dire di che proprietà è; le `--tw-*` di Tailwind sono escluse.
- [x] Nome originale quando esiste (campo `names`), altrimenti resta il valore o il nome generato.
- [x] Breakpoint da `min-width`/`max-width` (anche `width >= …`), senza doppioni; `em`/`rem` = 16px; un `max-width` 1px sotto un `min-width` è lo stesso breakpoint. [breakpoints.ts](../engine/src/breakpoints.ts).
- [x] Report: nome sopra il valore nei campioni, sezione Breakpoints.
- [x] Test: 97 su 97 (anche un foglio di stile verso un indirizzo bloccato che non arriva al server interno).

Provato su tailwindcss.com (`--radius-*`, `--shadow-*`, `--spacing`, 9 breakpoint), python.org (`--color-*`) e getbootstrap.com (`--bs-spacer-*`, 5 breakpoint), a 1280 e 390 px.

**Fatto quando:** il report mostra i breakpoint e usa il nome originale dei token quando è presente nel CSS.

---

## 8. Una lettura, raw.json e colori moderni *(fatto)*

Il report ora si calcola da `raw.json`: [capture.ts](../engine/src/capture.ts) legge la pagina (browser), [report.ts](../engine/src/report.ts) calcola il report senza browser. `analyzeUrl` = `captureUrl` + `reportFromRaw`; il server non cambia.

- [x] Leggere gli stili di tutti gli elementi visibili in un solo passaggio. Era già fatto da [readElements.ts](../engine/src/readElements.ts).
- [x] Salvare il risultato in `raw.json`: `node src/cli.ts <url> --raw out/raw.json`. Lo schema in [types/raw.ts](../engine/src/types/raw.ts) è stato ridotto a quello che il report usa (elementi, fogli letti, variabili risolte con il numero di `var()`, condizioni `@media`); la bozza completa (font, pseudo-elementi, screenshot…) resta nella cronologia di git e torna una proprietà alla volta.
- [x] Ricavare le tre palette (e tutto il resto del report) da `raw.json`, senza riaprire il sito: `node src/cli.ts --from out/raw.json`. Su tailwindcss.com il report dal vivo e quello da `raw.json` sono identici.
- [x] Colori moderni con culori: [color.ts](../engine/src/color.ts) (`colorToHex`) legge `oklch()`, `oklab()`, `lab()`, `color(display-p3 …)`; fuori sRGB riduce il croma in OKLCH. Restano esclusi i colori con alpha < 1. Su tailwindcss.com: da 3 colori a 190 sfondi e 19 colori di testo, con i nomi `--color-*`.
- [x] Scorrere la pagina fino in fondo prima della lettura: [scrollPage.ts](../engine/src/scrollPage.ts), una schermata alla volta, al massimo 5 s o 30 schermate, poi di nuovo in cima. Costa 0,6–2,4 s (tailwindcss.com, vercel.com, python.org).
- [x] `raw.json` salvato come caso di test: [test/fixtures/colors.raw.json](../engine/test/fixtures/colors.raw.json), catturato da `colors.html` con `node test/fixtures/saveFixtures.ts`; [report.test.ts](../engine/test/report.test.ts) lo legge senza browser. 109 test su 109.

**Fatto quando:** le tre palette del report arrivano da `raw.json` e comprendono anche i colori `oklch()` e `lab()` opachi.

---

## 9. Tipografia *(fatto)*

Dopo i colori, la tipografia è ciò che si nota di più nel report. Si contano solo gli elementi che contengono testo direttamente, come già avviene per i colori del testo.

- [x] Estrarre font, dimensioni, pesi, interlinea e spaziatura tra lettere: nuovi campi in [readElements.ts](../engine/src/readElements.ts) (anche `tag`, livello del titolo più vicino, numero di caratteri del testo proprio e se l'elemento è dentro `pre`/`code`/`kbd`/`samp`). `@font-face` letti con css-tree in [cssSource.ts](../engine/src/cssSource.ts): solo indirizzi, gli URL `data:` si scartano.
- [x] Distinguere il font dei titoli da quello del testo: titoli = il font più usato dentro `h1`–`h6`; testo = quello con più caratteri fuori dai titoli e dal codice; il codice ha il suo ruolo. [fonts.ts](../engine/src/fonts.ts).
- [x] Verificare quale font viene davvero usato: [readFonts.ts](../engine/src/readFonts.ts) aspetta `document.fonts.ready` e chiede a Chromium (CDP, `CSS.getPlatformFontsForNode`) quale font ha disegnato il testo, uno stack alla volta. Tre casi: `web` (web font caricato; il nome è quello del file, quindi `__Inter_d65c78` diventa Inter), `system` (dipende dal dispositivo), `fallback` (web font dichiarato ma non caricato).
- [x] Raggruppare i valori in stili: combinazione di famiglia, dimensione, peso, interlinea e spaziatura. H1–H6 = lo stile più usato a quel livello; body = quello con più caratteri; caption = il più usato più piccolo del body, non nel font del codice. [typography.ts](../engine/src/typography.ts).
- [x] Ordinare le dimensioni e cercare un rapporto costante: il rapporto classico più grande (1.618 … 1.125) che spiega almeno l'80% delle dimensioni distinte, con tolleranza del 2% e almeno 3 gradini, partendo dal body. Stessa logica dell'unità base delle spaziature.
- [x] Mostrare nel report font, scala e stili con un'anteprima: [TypographySection.tsx](../client/src/components/TypographySection.tsx). I Google Fonts si caricano da Google; gli altri font usano quelli del dispositivo. Il report riporta nome, provider (Google Fonts, Adobe Fonts, Bunny Fonts, Self-hosted o il dominio) e URL.
- [x] Aggiungere i test: 141 su 141. `raw.json` passa al formato 2; nuova fixture `typography.html` (scala 1.25, web font che non si carica).

Provato su tailwindcss.com (Inter self-hosted, IBM Plex Mono per il codice, nessun rapporto costante), python.org (Source Sans Pro e Flux self-hosted, Consolas per il codice) e getbootstrap.com (Geist da Google Fonts, `--bs-font-size-*`), a 1280 e 390 px. Il report da `raw.json` è identico a quello dal vivo.

**Fatto quando:** il report mostra i font, la scala delle dimensioni e gli stili di testo.

---

## 10. Palette: ruoli, scale, prove *(fatto)*

È il passaggio da un elenco di colori a una palette con un significato. Distingue il progetto da strumenti come CSS Stats. Le tre liste (sfondi, testo, bordi) diventano una sola palette di token ([palette.ts](../engine/src/palette.ts)); nel report la sostituisce la sezione Colors ([PaletteSection.tsx](../client/src/components/PaletteSection.tsx)), la lastra in cima resta.

- [x] Comporre i colori semitrasparenti sullo sfondo che hanno dietro: [backdrops.ts](../engine/src/backdrops.ts) calcola la pila degli sfondi seguendo gli antenati nel DOM (nuovo campo `parent`); la radice segue il CSS (senza sfondo prende quello di `body`, poi il bianco della tela). Sfondi composti sul genitore, testo, bordi e icone sullo sfondo dell'elemento. Calcolo in sRGB come il browser (`composite`, `solidOn` in [color.ts](../engine/src/color.ts)).
- [x] Leggere anche sfumature, fill e stroke degli SVG, ::before e ::after: nuovi campi in [readElements.ts](../engine/src/readElements.ts); fermate delle sfumature come sfondi (l'area si divide tra le fermate), [iconColors.ts](../engine/src/iconColors.ts) per gli SVG, pseudo-elementi disegnati (con testo o con dimensioni). `raw.json` passa al formato 3.
- [x] Raggruppare i colori quasi uguali con Delta E: CIEDE2000 < 2,5, dal più usato, confronto solo con il primo colore del gruppo (niente catene). Su python.org si uniscono #2b5b84/#2d618c (2,15) e #3776ab/#3677a9/#3571a3 (fino a 2,31). Restano separati due colori che hanno ognuno una variabile del sito (gray-50 e gray-100 di Tailwind distano 1,3) o che coprono ognuno almeno il 5% dell'area degli sfondi (una card #f9fafb su bianco dista 1,2).
- [x] Ricostruire le scale: grigio se il croma OKLCH è quasi nullo, o basso e sotto il 30% del massimo possibile a quella luminosità (slate è grigio, #eff6ff è un azzurro pallido); le altre famiglie per fasce di tinta. Gradini 50…950 sulla luminosità del neutral di Tailwind v4, monotoni e senza ripetizioni dentro la famiglia (programmazione dinamica).
- [x] Assegnare i ruoli: background (area esposta più grande), surface (sfondo neutro vicino in luminosità), text (più caratteri), text-muted (neutro con al massimo l'80% del contrasto del testo, almeno il 5% dei caratteri), border (più bordi), primary (colore saturo più usato su link e bottoni). Un colore può avere più ruoli.
- [x] Generare un nome: il primo ruolo, altrimenti famiglia e gradino (`gray-700`); il nome della variabile del sito resta a parte e nel report ha la precedenza.
- [x] Salvare per ogni token le prove (usi per sorgente, elementi interattivi, area, caratteri, fino a 3 selettori di esempio, colori raggruppati, usi semitrasparenti) e la confidenza (alta/media/bassa) con le ragioni in parole. Una variabile del sito con un nome coerente col ruolo alza la confidenza di un livello.
- [x] Mostrare ruoli, scale, prove e confidenza nel report: 6 schede dei ruoli, una riga per scala, tutti i colori; il clic su un colore apre sotto il blocco un pannello con le prove e il pulsante per copiare. La lastra ha una fascia per sorgente (Icons solo se ci sono).
- [x] Aggiungere i test: 160 su 160 (`palette.test.ts`, `iconColors.test.ts`, composizione nei test delle sorgenti, nuovi campi di `readElements`, fixture `colors.html` con sfumatura, icona, `::before` e due link quasi uguali).

Provato su python.org (61 colori → 47 token, primary `--color-blue` alta), getbootstrap.com (26 → 20, primary viola `--bs-accent-base`, surface `--bs-bg-1`) e tailwindcss.com (220 → 212: il sito mostra tutta la palette di Tailwind), a 1280 e 390 px. Ruoli dal vivo e da `raw.json` identici.

**Fatto quando:** il report mostra i colori per ruolo e, per ogni token, dove è usato e quanto è affidabile.
