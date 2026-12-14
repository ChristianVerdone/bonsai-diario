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

## Oggi e diario

**Oggi** mostra le attività scadute, quelle con la finestra aperta (per priorità, poi
scadenza), quelle che si aprono entro 30 giorni e, nei mesi di controllo, le piante ancora
senza foto del mese. Le piante archiviate non compaiono.

- **Fatta** apre il modulo del diario già compilato e collega voce e attività. Eliminando la
  voce, l'attività torna da fare.
- **Rimanda** di 2 settimane o un mese sposta l'inizio (da oggi, se la finestra è già aperta)
  e lascia almeno 14 giorni per farlo; «All'anno prossimo» sposta l'intera finestra.
- **Salta** la toglie da Oggi; dal dettaglio si può riaprire.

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
