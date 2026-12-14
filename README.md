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

## Librerie

| Libreria          | Motivo                                       |
| ----------------- | -------------------------------------------- |
| `fflate`          | Il browser non ha un'API per creare ZIP      |
| `vite-plugin-pwa` | Genera manifest e precache per l'uso offline |

## Punti da verificare

| Punto                               | Stato                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| Condivisione dello ZIP              | Chrome (Android) non la permette. Su iPhone: da provare                                           |
| Claude legge le foto dentro lo ZIP  | Da provare                                                                                        |
| Archiviazione persistente su iPhone | Da provare. Secondo WebKit il limite di 7 giorni riguarda Safari, non le app sulla schermata Home |
| Badge sull'icona                    | Su iPhone serve l'app installata e il permesso notifiche: da provare                              |
| Orientamento delle foto             | Da provare                                                                                        |

Gli esiti delle prove sul telefono vanno in `PROVE.md`.
