# Bonsai Diario

App installabile (PWA) per il diario dei bonsai. Funziona offline e i dati restano solo sul
telefono.

App pubblicata: <https://christianverdone.github.io/bonsai-diario/>. Su iPhone: aprila in
Safari, poi Condividi e “Aggiungi alla schermata Home”.

## Sviluppo

```
npm install
npm run dev
npm test
npm run lint
npm run build
```

Le icone si rigenerano con `powershell -NoProfile -File scripts/genera-icone.ps1`.

## Importare le schede

`npm run importa-schede` legge le cartelle accanto al progetto (sola lettura) e scrive
`dati-locali/import-iniziale.json` con un riepilogo da controllare. Il file va portato sul
telefono e aperto da **Esporta → Importa dati**, nell'app installata. Formato e regole in
[docs/formato-dati.md](docs/formato-dati.md).

## Foto

Dalla scheda di una pianta, **Foto di controllo** apre la fotocamera con la foto di riferimento
in trasparenza; se la fotocamera dal vivo non va, restano quella di iPhone e la galleria. Le
foto si salvano nell'app (lato lungo 2560 px, miniatura 320 px) e si confrontano con un
cursore. Finché non c'è il backup (Fase 4) sono l'unica copia: quelle scattate nell'app non
finiscono nella galleria del telefono.

## Librerie

| Libreria          | Motivo                                       |
| ----------------- | -------------------------------------------- |
| `idb`             | Aggiunge le promise a IndexedDB              |
| `fflate`          | Il browser non ha un'API per creare ZIP      |
| `vite-plugin-pwa` | Genera manifest e precache per l'uso offline |

## Punti da verificare

| Punto                               | Stato                                                                                           |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| Condivisione dello ZIP              | Funziona su iPhone (Chrome su Android non la permette)                                          |
| Claude legge le foto dentro lo ZIP  | Sì, verificato il 14/12/2026                                                                    |
| Archiviazione persistente su iPhone | Concessa. Secondo WebKit il limite di 7 giorni riguarda Safari, non le app sulla schermata Home |
| Badge sull'icona                    | Impostato senza errori con il permesso notifiche; comparsa sull'icona da confermare             |
| Orientamento delle foto             | Corretto con `imageOrientation: 'from-image'`                                                   |
| Risoluzione della fotocamera        | Senza richieste esplicite dà 480×640: dalla 0.3.0 l’app chiede 4032×3024; da verificare         |

Gli esiti delle prove sul telefono vanno in `PROVE.md`.
