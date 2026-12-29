# Prove sul telefono (iPhone)

## Fase 0

14/12/2026, iPhone con iOS (user agent: Safari 27.2), app aggiunta alla schermata Home,
versione 0.1.0.

| Prova                                         | Esito         | Note                                              |
| --------------------------------------------- | ------------- | ------------------------------------------------- |
| Aggiunta alla schermata Home                  | Superata      | `Installata: sì`                                  |
| Apertura in modalità aereo                    | Superata      | Confermata sull'iPhone                            |
| Condivisione dello ZIP                        | Superata      | `canShare: sì` e lo ZIP è arrivato a Claude       |
| Claude descrive forme, colori e numero giusti | Superata      | Triangolo rosso, cerchio blu, numero 7            |
| Download dello ZIP                            | Da confermare |                                                   |
| Archiviazione persistente                     | Superata      | `persist()` concesso; quota 41 GB                 |
| Badge sull'icona                              | Da confermare | Permesso concesso e valore impostato senza errori |
| Fotocamera dal vivo                           | Da migliorare | Si apre, ma a 480×640 se non si chiede di più     |
| Foto verticale mostrata dritta                | Superata      | 3024×4032, verticale                              |

## Fase 1

| Prova                                                               | Esito         | Note                                                       |
| ------------------------------------------------------------------- | ------------- | ---------------------------------------------------------- |
| La versione 0.2.0 compare in Oggi                                   | Superata      | L'import esiste solo dalla 0.2.0                           |
| Il file .json si può selezionare                                    | Superata      |                                                            |
| Anteprima: 10 piante, 10 voci di diario, 45 attività, 5 da rivedere | Da confermare |                                                            |
| Le 10 piante compaiono con dati, cura e diario                      | Parziale      | Le piante ci sono tutte; dati, cura e diario da confermare |
| Reimportando lo stesso file risultano 0 nuovi                       | Da confermare | Verificato solo su Chrome da PC                            |

## Fase 2

Versione 0.3.0: nuovo aspetto "Giardino" e foto.

| Prova                                                       | Esito    | Note                                                            |
| ----------------------------------------------------------- | -------- | --------------------------------------------------------------- |
| La versione 0.3.0 compare in Oggi                           | Superata |                                                                 |
| Aspetto chiaro e scuro, uso con una mano                    | Superata | “Molto meglio così”                                             |
| Fotocamera dal vivo: risoluzione dello scatto               | Superata | Solo la richiesta di permesso, nessun avviso: almeno 1600 px    |
| La foto di riferimento si sovrappone e aiuta l'inquadratura | Superata | Si vede in trasparenza e piace                                  |
| Foto da "Fotocamera di iPhone" e dalla galleria, dritte     | Superata |                                                                 |
| Due foto di controllo confrontate con il cursore            | Superata | È il "Fatto quando" della fase                                  |
| Le foto restano dopo aver chiuso e riaperto l'app           | Superata |                                                                 |
| Modificare i dettagli di una foto                           | Superata | Fallita nella 0.3.0 (WebKit, bug 235687), superata con la 0.3.1 |

## Fase 3

Provata sull’iPhone il 15/12/2026: l’utente conferma che tutto funziona. Versione 0.4.0: interventi, misure, attività e schermata Oggi. La prima finestra delle schede
si apre il 20/02/2027: per provare subito si usa un’attività creata a mano, da eliminare dopo
insieme alla sua voce di diario.

| Prova                                                            | Esito         | Note                                             |
| ---------------------------------------------------------------- | ------------- | ------------------------------------------------ |
| La versione 0.4.0 compare in fondo a Oggi                        | Superata      | Chiudere e riaprire l’app                        |
| Un’attività creata a mano (finestra da oggi) compare in Oggi     | Superata      |                                                  |
| Un’attività importata compare in Oggi nella sua finestra         | Da confermare | Possibile dal 21/01/2027                         |
| Fatta: il modulo arriva compilato                                | Superata      |                                                  |
| Con Scatta e Dalla galleria le foto si allegano, e sono dritte   | Superata      | Anche le foto da Fotocamera di iPhone e galleria |
| La voce compare nel diario della pianta con le foto              | Superata      | È il “Fatto quando”                              |
| Rimanda e Salta spostano o tolgono l’attività da Oggi            | Superata      |                                                  |
| Nuova misura con la virgola (es. 12,5) e variazione nella scheda | Superata      |                                                  |
| Le foto di controllo dovute portano alla fotocamera giusta       | Superata      |                                                  |
| Diario, misure e foto restano dopo aver chiuso e riaperto l’app  | Superata      |                                                  |

## Fase 4

Provata sull’iPhone il 16/12/2026: l’utente conferma che tutto funziona. Versione 0.5.0: backup completo (ZIP con dati e foto originali) e ripristino. È il
"Fatto quando" della fase, e il rischio più serio dell'app: **le foto sono sul telefono e
da nessun'altra parte finché non fai un backup e lo salvi fuori dall'app**.

| Prova                                                                             | Esito    | Note                                                      |
| --------------------------------------------------------------------------------- | -------- | --------------------------------------------------------- |
| La versione 0.5.0 compare in fondo a Oggi                                         | Superata | Chiudere e riaprire l’app                                 |
| In Oggi compare l’avviso "Non hai ancora fatto nessun backup"                     | Superata | Sparisce dopo il primo backup salvato                     |
| Esporta → Prepara backup mostra nome, numero di foto e dimensione                 | Superata |                                                           |
| Condividi o salva in File: il file `bonsai-backup-AAAA-MM-GG.zip` finisce in File | Superata | Meglio su iCloud Drive; poi "Ultimo backup" diventa oggi  |
| Ripristina: scegliendo il file si vede l’anteprima con i numeri giusti            | Superata | Piante, diario, attività, misure e foto devono coincidere |
| Ripristina → Unisci con il file appena fatto non cambia nulla                     | Superata | Tutto "Uguali"                                            |
| **Prova di ripristino vera** (vedi sotto)                                         | Superata | È il "Fatto quando" della fase                            |

### Prova di ripristino, in questo ordine

1. Fai il backup e salvalo in **File**; meglio una seconda copia altrove (iCloud Drive, Mac).
2. Esporta → Ripristina, scegli quel file e controlla che l’anteprima corrisponda a quello
   che hai nell’app (numero di piante, foto, voci di diario). Poi non confermare.
3. **Solo dopo**: cancella l’app dalla schermata Home, reinstalla da Safari ("Aggiungi alla
   schermata Home"), apri Esporta → Ripristina, scegli il file e **Sostituisci tutto**.
4. Controlla che piante, foto, diario e misure ci siano tutte. Apri alcune foto a tutto
   schermo e guarda il bordo in basso: una foto danneggiata avrebbe la parte bassa grigia.
5. Se durante "Prepara backup" l’app si ricarica da sola, segnalalo: vuol dire che con
   molte foto la memoria dell’iPhone non basta.

Se qualcosa non torna, non toccare altro e dimmi cosa vedi: il file di backup resta valido.

## Fase 5

Provata sull’iPhone e confermata dall’utente: tutto funziona. Versione 0.6.0: report per Claude (ZIP con schede e foto ridotte) e import di `piano.json`.

| Prova                                                                        | Esito    | Note                                     |
| ---------------------------------------------------------------------------- | -------- | ---------------------------------------- |
| La versione 0.6.0 compare in fondo a Oggi                                    | Superata | Chiudere e riaprire l’app                |
| Esporta → Report per Claude mostra numero di foto e dimensione stimata       | Superata |                                          |
| Prepara report, poi Condividi: lo ZIP arriva in File o nell’app Claude       | Superata |                                          |
| Caricato in chat, Claude legge schede e foto                                 | Superata | Chiedigli di descrivere una foto precisa |
| Claude restituisce `piano.json` e l’app lo importa senza errori              | Superata | È il "Fatto quando" della fase           |
| Le attività importate compaiono nelle piante giuste                          | Superata |                                          |
| Importare di nuovo lo stesso piano segnala ogni voce come possibile doppione | Superata | Con "Salta" non cambia nulla             |

### Come fare la prova

1. Esporta → Report per Claude. Se vuoi, apri "Piante e domande" e scrivi una domanda.
2. **Prepara report**, poi **Condividi o salva in File**.
3. In una chat con Claude carica lo ZIP e scrivi: "Leggi LEGGIMI-CLAUDE.md e fai quello che chiede".
4. Salva il `piano.json` in File; se Claude lo scrive solo come testo, copialo.
5. Nell’app: Esporta → **Importa il piano di Claude**, scegli il file o incolla il testo.
6. Se l’app mostra errori, copiali a Claude: indicano il campo da correggere.
7. Se durante "Prepara report" l’app si ricarica da sola, segnalalo.

## Fase 6

Da provare sull’iPhone. Versione 0.12.0: giro foto, file calendario `.ics`, numero sull’icona, Impostazioni,
lavori riconoscibili dall’icona.

| Prova                                                                                 | Esito      | Note                                                                                            |
| ------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| La versione 0.12.0 compare in fondo a Oggi                                            | Da provare | Chiudere e riaprire l’app                                                                       |
| Oggi raggruppa per lavoro: icona grande, poi foto e nome delle piante                 | Da provare | Senza foto compare una foglia                                                                   |
| Oggi → Inizia il giro: dopo Salva e avanti la fotocamera passa al lato successivo     | OK         | Fronte, retro, sinistra, destra                                                                 |
| La conferma dello scatto riempie lo schermo: foto intera e due pulsanti grandi        | OK         | Nella 0.9.0 metà schermo restava vuota                                                          |
| Uscendo a metà e rientrando, il giro riprende dal primo lato che manca                | OK         | Con un’attività di foto aperta                                                                  |
| Finita una pianta, l’app mostra le istruzioni e propone di segnare fatta l’attività   | OK         | Lasciala da fare se manca qualcosa                                                              |
| Nel giro la fotocamera si riaccende a ogni scatto senza richiedere il permesso        | OK         |                                                                                                 |
| Lavoro con due o più piante → Fatta per più piante: salvando spariscono tutte da Oggi | Da provare | Ogni pianta ha la sua voce nel Diario                                                           |
| Con titoli diversi (rinvasi) nessuna pianta è già spuntata                            | Da provare | Quando si aprono; ogni pianta tiene le sue istruzioni                                           |
| Aprendo un rinvaso, vaso, radici, terriccio e funghi si leggono a distanza            | OK         | Scheda pianta → Attività → un rinvaso. Prova a telefono appoggiato                              |
| Fine pianta nel giro: altezza e circonferenza si salvano, il diametro si calcola      | Da provare | Circonferenza 10 cm → diametro 31,8 mm. Poi le trovi in Misure                                  |
| Nella scheda pianta le attività vengono per prime e le sezioni si aprono              | Da provare |                                                                                                 |
| Le icone dei lavori si capiscono al volo                                              | Da provare | Segnare quelle poco chiare                                                                      |
| Impostazioni (ingranaggio) apre Esporta e Importa                                     | Da provare |                                                                                                 |
| Importa → Scegli il file e Ripristina → Scegli il backup aprono File                  | Da provare | Basta aprire la scelta e annullare                                                              |
| I campi data restano nei bordi in Attività fatta e Modifica attività                  | OK         | Nella 0.8.1 uscivano a destra e si sovrapponevano                                               |
| Impostazioni: mesi e regole restano dopo aver chiuso e riaperto l’app                 | Da provare |                                                                                                 |
| Impostazioni → Attiva il numero: compare sull’icona                                   | Da provare | Serve un’attività con la finestra aperta. Se il pulsante non c’è e leggi "Attivo", va bene così |
| Il file `.ics` si apre e il calendario propone di aggiungere gli eventi               | Da provare |                                                                                                 |
| Gli eventi coprono la finestra giusta, ultimo giorno compreso                         | Da provare |                                                                                                 |
| L’avviso di apertura arriva alle 9                                                    | Da provare | È il "Fatto quando" della fase                                                                  |
| L’avviso "Mancano 7 giorni" arriva alle 9                                             | Da provare | È il "Fatto quando" della fase                                                                  |
| Dopo Rimanda e una nuova esportazione l’evento si sposta, senza doppioni              | Da provare |                                                                                                 |

### Come fare la prova

1. Nel Calendario di iPhone crea un calendario nuovo, "Bonsai": se qualcosa va storto si
   cancella quello e basta.
2. Nell’app crea un’attività di prova con la finestra **da domani a tra 9 giorni**.
3. Impostazioni → Esporta → Calendario → **Condividi o salva in File**, poi apri il file da File e aggiungi
   gli eventi al calendario "Bonsai". Se vedi solo un’anteprima,
   manda il file a te stesso per email e aprilo da Mail. Annota quale strada funziona.
4. Domani alle 9 deve arrivare l’avviso di apertura, dopodomani alle 9 "Mancano 7 giorni".
5. Poi tocca **Rimanda** sull’attività di prova, esporta e importa di nuovo: l’evento deve
   spostarsi. Se ne compaiono due, segnalalo.
6. Per il numero sull’icona crea un’attività con la finestra già aperta, poi chiudi l’app.
7. Alla fine elimina le attività di prova.
