# Bonsai Diario

PWA per tenere il diario dei bonsai, le foto di controllo e i lavori stagionali, con
export di un report per Claude. Specifica: `PIANO-SVILUPPO-APP.md` (solo in locale, non
nel repository). Si sviluppa una fase alla volta: alla fine di ogni fase l'utente prova
l'app sul suo iPhone prima di andare avanti.

## Comandi

- `npm run dev`: server di sviluppo
- `npm test`: test (Vitest)
- `npm run lint`: ESLint e Prettier
- `npm run importa-schede`: schede markdown → `dati-locali/import-iniziale.json`
- `npm run build`: controllo dei tipi e build in `dist/`

## Regole

- Prima le API native del browser, poi le librerie. Ogni libreria in più va motivata nel README.
- Nessun framework UI, nessun backend: i dati restano sul telefono.
- Interfaccia in italiano, per iPhone e uso con una mano; bersagli di tocco almeno 44 px.
- Date come stringhe `AAAA-MM-GG`.
- Il repository è pubblico: nessun dato personale sulle piante, neanche nei test.
- Non cambiare `base` in `vite.config.ts`: cambiando indirizzo si perdono i dati sul telefono.
- `C:\BONSAI\<pianta>\` è in sola lettura.
