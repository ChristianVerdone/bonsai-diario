# Formato dei dati

## `dati.json`

Usato dall'import iniziale e dal backup.

```json
{
  "formato": "bonsai-dati",
  "schemaVersione": 1,
  "generatoIl": "2026-12-14T10:00:00.000Z",
  "piante": [],
  "interventi": [],
  "attivita": [],
  "misure": [],
  "foto": [],
  "daRivedere": [{ "pianta": "slug", "testo": "cosa controllare a mano" }],
  "impostazioni": { "mesiControllo": [3, 6, 9, 12], "regoleComuni": [] }
}
```

I campi dei record sono in `src/db/tipi.ts`. `foto` può mancare (vale `[]`): nel backup elenca
le foto senza i byte (`id` solo lettere, numeri, `_` e `-`).

## Backup (`bonsai-backup-AAAA-MM-GG.zip`)

```
dati.json              (primo, compresso)
foto/<id>.jpg          (originale, lato lungo 2560 px)
miniature/<id>.jpg     (miniatura, 320 px)
```

- `dati.json` ha l'involucro qui sopra con `foto` compilato e `impostazioni.ultimoBackup`
  uguale alla data del backup.
- Una foto in `dati.json` senza i due file nello ZIP non si ripristina (l'anteprima la conta).
- `schemaVersione` più alta di quella dell'app: il file viene rifiutato. Più bassa: si applica
  la catena di migrazioni (`MIGRAZIONI_DATI` in `src/import/dati.ts`, oggi vuota).

## Ripristino

- **Unisci**: confronto per `id`; vince il `modificatoIl` più recente, a parità resta il
  telefono. Una pianta con lo stesso `slug` ma un altro id si collega a quella esistente. Le
  impostazioni del telefono restano.
- **Sostituisci tutto**: cancella piante, diario, attività, misure e impostazioni e le foto non
  presenti nel backup; poi carica il file.
- Dopo il ripristino i collegamenti si riparano: foto, attività o interventi che non esistono
  più vengono tolti da `fotoIds`, `attivitaId`, `interventoId` e `fotoRiferimentoId`.

## Import nell'app

- **Aggiungi** (predefinito): inserisce solo gli id che non ci sono. Le modifiche fatte sul
  telefono restano. Una pianta con lo stesso nome breve (`slug`) di una esistente non viene
  duplicata: i suoi record si collegano a quella.
- **Sostituisci tutto**: cancella piante, diario, attività, misure e impostazioni e carica
  il file. Le foto restano solo se la loro pianta è nel file.
- Gli id dell'import iniziale derivano da pianta, sezione e testo della riga: rieseguendo
  lo script restano uguali. Se cambi il testo di una riga nella scheda, quella riga viene
  importata come nuova accanto alla vecchia.

## Periodi e finestre

Il testo dopo la prima virgola diventa la condizione ("Inverno, a pianta spoglia").

| Periodo             | Finestra                            |
| ------------------- | ----------------------------------- |
| Marzo               | 1/3 - 31/3                          |
| Aprile              | 1/4 - 30/4                          |
| Fine febbraio-marzo | 20/2 - 31/3                         |
| Maggio-giugno       | 1/5 - 30/6                          |
| Maggio-agosto       | 1/5 - 31/8                          |
| Primavera           | 1/3 - 31/5                          |
| Tarda primavera     | 1/5 - 15/6                          |
| Estate              | 1/6 - 31/8                          |
| Primavera-estate    | 1/3 - 31/8                          |
| Fine inverno        | 1/2 - 15/3                          |
| Tutto l'anno        | 1/1 - 31/12                         |
| Inverno             | 1/12 - fine febbraio dell'anno dopo |
| Autunno-inverno     | 1/9 - fine febbraio dell'anno dopo  |
| Ottobre-aprile      | 1/10 - 30/4 dell'anno dopo          |

Con due anni ("2027-2028") la finestra esiste solo se è continua: periodi a cavallo
dell'anno, oppure "Tutto l'anno". Gli altri casi, i periodi con "o" e quelli non in
tabella finiscono in `daRivedere` e nelle note della pianta.

## Tipo e priorità delle attività importate

Il tipo viene dalla prima parola chiave nel testo (le frasi che iniziano con "nessun"
sono ignorate). Priorità: 2 per i rinvasi, 1 per le attività di solo riparo (anche in casa o dal gelo), protezione
o ombra (tipo "altro"), 3 per il resto.

## Report (`bonsai-report-AAAA-MM-GG.zip`)

```
LEGGIMI-CLAUDE.md, riepilogo.md, regole.md, dati.json
piante/<slug>/report.md
piante/<slug>/foto/AAAA-MM-GG_<tipo>[_<lato>][_2].jpg   (lato lungo 1600 px)
```

Il suo `dati.json` ha `formato: "bonsai-report"`, il campo `periodo` e, per ogni foto, il
campo `file`. Il formato è diverso apposta: un report non si può ripristinare come backup.

## `piano.json` (Claude → app)

```json
{
  "formato": "bonsai-piano",
  "versione": 1,
  "note": "facoltative",
  "attivita": [
    {
      "pianta": "pianta-di-esempio",
      "tipo": "potatura",
      "titolo": "Titolo",
      "finestraInizio": "2027-03-01",
      "finestraFine": "2027-03-31",
      "priorita": 3
    }
  ]
}
```

- Facoltativi: `dettagli`, `condizione`, `motivo`. `pianta` è lo slug.
- L'app legge il primo oggetto JSON del testo, quindi accetta anche un blocco di codice.
- Possibile doppione: attività ancora da fare, stessa pianta e tipo, finestre sovrapposte.
- Le attività importate hanno `origine: "piano-claude"` e un `pianoId` comune.
