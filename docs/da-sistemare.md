# Da sistemare

Cose notate durante il lavoro, da riprendere più avanti. Non bloccano il passo corrente.

- **Colori `oklch()`/`oklab()` esclusi.** Su tailwindcss.com (Tailwind v4) le palette mostrano solo 3 colori: quasi tutti i colori del sito sono in `oklch()` e `rgbToHex` li scarta. Le ombre li mostrano già, perché usano il CSS così com'è. Serve la conversione (culori, già nello stack).
- **Margini `auto`.** Arrivano come misura calcolata (es. 312px) e finiscono fuori scala nelle spaziature. Per riconoscerli servirebbe leggere il valore dichiarato, non quello calcolato.
