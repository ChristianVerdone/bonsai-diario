// Lo stesso lavoro fatto su più piante: una data, una nota, una voce di diario per pianta.
import type { Database } from '../db/database';
import { salvaIntervento } from '../db/diario';
import { agenda } from '../diario/agenda';
import { dataLocale, ultimePerPianta } from '../foto/linea';
import { dataBreve } from '../ui/date';
import { el } from '../ui/dom';
import { etichettato, riquadroFoto } from '../ui/foto';
import { aspettoLavoro, notaInsieme, riquadroIcona, stessoLavoro } from '../ui/lavori';
import { ErroreModulo, modulo, nonTrovato, vai } from '../ui/modulo';

export async function completaInsieme(
  db: Database,
  attivitaId: string,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const [piante, attivita, foto] = await Promise.all([
    db.getAll('piante'),
    db.getAll('attivita'),
    db.getAll('foto'),
  ]);
  const oggi = dataLocale();
  const { scadute, aperte } = agenda(attivita, piante, oggi);
  const daFare = [...scadute, ...aperte];
  const scelta = daFare.find((a) => a.id === attivitaId);
  if (!scelta) return nonTrovato('Attività non trovata');

  const simili = stessoLavoro(daFare, scelta);
  const nomi = new Map(piante.map((p) => [p.id, p.nome]));
  const ultime = ultimePerPianta(foto);
  const stessoTitolo = simili.every((a) => a.titolo === scelta.titolo);
  const stesseIstruzioni = simili.every((a) => a.dettagli === scelta.dettagli);

  const righe = simili.map((a) => {
    // Lavori con titoli diversi (i rinvasi, ognuno nel suo vaso) si scelgono uno a uno.
    const spunta = el('input', {
      type: 'checkbox',
      checked: stessoTitolo,
      onchange: () => conta(),
    });
    const nodo = el(
      'li',
      {},
      el(
        'label',
        { className: 'pianta-lavoro spunta' },
        spunta,
        riquadroFoto(ultime.get(a.piantaId)?.miniatura, segnale, 'francobollo'),
        el(
          'span',
          { className: 'voce' },
          el('strong', { textContent: nomi.get(a.piantaId) ?? '' }),
          ...(stessoTitolo ? [] : [el('span', { textContent: a.titolo })]),
          el('span', {
            className: 'tenue',
            textContent:
              a.finestraFine < oggi
                ? `Scaduta il ${dataBreve(a.finestraFine, oggi)}`
                : `Entro il ${dataBreve(a.finestraFine, oggi)}`,
          }),
        ),
      ),
    );
    // L'id nasce col modulo: riprovando dopo un errore non nascono doppioni.
    return { a, spunta, nodo, interventoId: crypto.randomUUID() };
  });
  const scelte = () => righe.filter((r) => r.spunta.checked);

  const data = el('input', { type: 'date', required: true, value: oggi });
  const note = el('textarea', {
    rows: 4,
    value: stesseIstruzioni ? (scelta.dettagli ?? '') : '',
  });

  const { icona, nome } = aspettoLavoro(scelta);
  const { nodo, invia } = modulo({
    indietro: ['#/', 'Oggi'],
    titolo: 'Fatta per più piante',
    campi: [
      el('h2', { className: 'lavoro' }, riquadroIcona(icona), nome),
      ...(stessoTitolo ? [el('p', { textContent: scelta.titolo })] : []),
      el('ul', { className: 'piante-lavoro' }, ...righe.map((r) => r.nodo)),
      etichettato('Data', data),
      etichettato('Note, uguali per tutte', note),
      ...(stesseIstruzioni
        ? []
        : [
            el('p', {
              className: 'tenue',
              textContent: 'Nel diario di ogni pianta restano anche le sue istruzioni.',
            }),
          ]),
    ],
    salva: async () => {
      if (!scelte().length) throw new ErroreModulo('Scegli almeno una pianta.');
      for (const { a, interventoId } of scelte()) {
        await salvaIntervento(
          db,
          {
            id: interventoId,
            piantaId: a.piantaId,
            data: data.value || oggi,
            tipo: a.tipo,
            descrizione: a.titolo,
            note: notaInsieme(stesseIstruzioni ? undefined : a.dettagli, note.value),
            attivitaId: a.id,
          },
          [],
        );
      }
      vai('#/');
    },
  });

  const quante = el('span');
  invia.append(quante);
  const conta = () => (quante.textContent = `(${scelte().length})`);
  conta();
  return nodo;
}
