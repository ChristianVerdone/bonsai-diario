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
telefono e aperto da **Impostazioni → Importa**, nell'app installata. Formato e regole in
[docs/formato-dati.md](docs/formato-dati.md).

## Foto

Dalla scheda di una pianta, **Foto di controllo** apre la fotocamera con la foto di riferimento
in trasparenza; se la fotocamera dal vivo non va, restano quella di iPhone e la galleria. Le
foto si salvano nell'app (lato lungo 2560 px, miniatura 320 px) e si confrontano con un
cursore. Quelle scattate nell'app non finiscono nella galleria del telefono: l'unica copia
sicura è il backup (vedi sotto).

## Report per Claude e piano

**Impostazioni → Esporta → Report per Claude** crea `bonsai-report-AAAA-MM-GG.zip`: istruzioni per Claude,
riepilogo, regole, `dati.json` del periodo e, per ogni pianta, la scheda e al massimo 12 foto
ridotte a 1600 px. Si scelgono periodo, piante e domande. Entra anche l'ultima foto di
controllo precedente al periodo, per avere un confronto. Sopra i 30 MB l'app avvisa.

Claude risponde con un `piano.json`, che si importa da **Impostazioni → Importa**
(file o testo incollato). Prima di scrivere c'è un'anteprima per pianta: ogni
attività si può escludere, i possibili doppioni si saltano, si sostituiscono o si tengono
entrambi, gli identificativi sconosciuti vengono segnalati.

## Backup e ripristino

**Impostazioni → Esporta → Prepara backup** crea `bonsai-backup-AAAA-MM-GG.zip`: `dati.json` con tutti i
record, più le foto originali e le miniature. Si salva con **Condividi o salva in File**
(meglio su iCloud Drive) o con **Scarica**; l'avviso in Oggi ricorda il backup dopo 30 giorni.
Una foto illeggibile viene saltata e segnalata, senza bloccare il backup.

**Ripristina** legge lo stesso file e mostra un'anteprima prima di scrivere:

- **Unisci**: per ogni record vince quello modificato più di recente (confronto per id).
  Quello che hai cancellato dopo il backup torna.
- **Sostituisci tutto**: il telefono avrà solo ciò che c'è nel backup.

Un backup di una versione più vecchia dello schema viene portato alla versione attuale; uno di
una versione più recente viene rifiutato. Formato in [docs/formato-dati.md](docs/formato-dati.md).

## Oggi e diario

**Oggi** mostra le attività scadute, quelle con la finestra aperta (per priorità, poi
scadenza), quelle che si aprono entro 30 giorni e, nei mesi di controllo, le piante ancora
senza foto del mese. Le piante archiviate non compaiono.

- **Giro foto** passa da una pianta all'altra e chiede fronte, retro, sinistra e destra: ogni
  scatto è una foto di controllo con il suo lato. Ci entrano le piante senza foto del mese (nei
  mesi di controllo) e quelle con un'attività di foto aperta, cioè un'osservazione che ha "foto"
  nel titolo. Alla fine di ogni pianta propone di segnare fatta quell'attività e di annotare altezza e
  circonferenza alla base. Della circonferenza si salva il diametro (diviso π), anche in Nuova
  misura: è l'unico valore nei dati.
- **Fatta** apre il modulo del diario già compilato e collega voce e attività. Eliminando la
  voce, l'attività torna da fare.
- **Fatta per più piante** compare quando lo stesso lavoro è aperto su almeno due piante. Data e
  nota si scrivono una volta sola; ogni pianta riceve la sua voce di diario, con il titolo e le
  istruzioni della sua attività. Le foto si aggiungono poi dalla singola voce.
- Un'attività di **rinvaso** mostra in grande vaso, taglio delle radici, terriccio e funghi. Li legge
  dalle righe dei dettagli scritte come `Terriccio: 2 l`; tutto il resto rimane sotto Dettagli.
- **Rimanda** di 2 settimane o un mese sposta l'inizio (da oggi, se la finestra è già aperta)
  e lascia almeno 14 giorni per farlo; «All'anno prossimo» sposta l'intera finestra.
- **Salta** la toglie da Oggi; dal dettaglio si può riaprire.

## Calendario e numero sull'icona

**Impostazioni → Esporta → Calendario** crea `bonsai-calendario-AAAA-MM-GG.ics`, con un evento per ogni
attività aperta che copre tutta la finestra. Gli avvisi sono alle 9 del giorno di apertura e
alle 9 di 7 giorni prima della chiusura. Restano fuori le attività scadute e le piante
archiviate. Ogni evento ha un identificativo fisso e un numero di versione che cresce a ogni
modifica: servono al calendario per aggiornare l'evento invece di duplicarlo. Le attività
fatte o saltate vanno cancellate a mano dal calendario.

Il numero sull'icona conta le attività con la finestra aperta. Si attiva da **Impostazioni**
e si aggiorna solo quando si usa l'app, perché non c'è un server.

## Impostazioni

Terza voce della barra in basso. Da qui si aprono **Esporta** e **Importa**; sotto ci sono i
mesi delle foto di controllo, le regole comuni (entrano nel report), il numero sull'icona,
lo spazio usato e la versione. Mesi e regole si salvano appena si modificano.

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
| Importazione del file `.ics`        | Da provare su iPhone: apertura, avviso di chiusura, aggiornamento senza doppioni                |
| Badge sull'icona                    | Impostato senza errori con il permesso notifiche; comparsa sull'icona da confermare             |
| Orientamento delle foto             | Corretto con `imageOrientation: 'from-image'`                                                   |
| Risoluzione della fotocamera        | Senza richieste esplicite dà 480×640: dalla 0.3.0 l’app chiede 4032×3024; da verificare         |

Gli esiti delle prove sul telefono vanno in `PROVE.md`.
