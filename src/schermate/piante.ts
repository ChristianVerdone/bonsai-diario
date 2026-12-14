import type { Database } from '../db/database';
import type { Attivita, Foto } from '../db/tipi';
import { dataLocale, ordina } from '../foto/linea';
import { el } from '../ui/dom';
import { riquadroFoto } from '../ui/foto';
import { icona } from '../ui/icone';
import { contiene } from '../ui/testo';

const aperta = (a: Attivita) => a.stato === 'da-fare' || a.stato === 'rimandata';

export async function elencoPiante(
  db: Database,
  segnale: AbortSignal,
): Promise<HTMLElement> {
  const [piante, attivita, foto] = await Promise.all([
    db.getAll('piante'),
    db.getAll('attivita'),
    db.getAll('foto'),
  ]);
  piante.sort((a, b) => a.nome.localeCompare(b.nome, 'it'));

  const oggi = dataLocale();
  const aperte = new Map<string, number>();
  const urgenti = new Set<string>();
  for (const a of attivita.filter(aperta)) {
    aperte.set(a.piantaId, (aperte.get(a.piantaId) ?? 0) + 1);
    if (a.priorita === 1 && a.finestraInizio <= oggi && oggi <= a.finestraFine) {
      urgenti.add(a.piantaId);
    }
  }
  const ultima = new Map<string, Foto>();
  for (const f of ordina(foto)) {
    if (!ultima.has(f.piantaId)) ultima.set(f.piantaId, f);
  }

  const intestazione = el(
    'div',
    { className: 'intestazione' },
    el('h1', { textContent: 'Piante' }),
    el('a', { href: '#/piante/nuova', className: 'pulsante' }, icona('piu'), 'Nuova'),
  );

  if (!piante.length) {
    return el(
      'section',
      {},
      intestazione,
      el(
        'div',
        { className: 'vuoto' },
        icona('foglia'),
        el('p', { textContent: 'Non ci sono ancora piante.' }),
        el('a', {
          href: '#/importa',
          className: 'pulsante',
          textContent: 'Importa le schede',
        }),
      ),
    );
  }

  const ricerca = el('input', {
    type: 'search',
    placeholder: 'Cerca per nome',
    ariaLabel: 'Cerca per nome',
  });
  const archiviate = el('input', { type: 'checkbox' });
  const griglia = el('ul', { className: 'griglia' });
  const etichetta = (testo: string, classe = '') =>
    el('span', { className: `etichetta ${classe}`.trim(), textContent: testo });
  // Le card si creano una volta sola: la ricerca non rifà le immagini.
  const carte = piante.map((pianta) => {
    const n = aperte.get(pianta.id) ?? 0;
    const voce = el(
      'li',
      {},
      el(
        'a',
        { href: `#/piante/${pianta.id}`, className: 'card' },
        riquadroFoto(ultima.get(pianta.id)?.miniatura, segnale),
        el(
          'span',
          { className: 'card-testo' },
          el('strong', { textContent: pianta.nome }),
          el(
            'span',
            { className: 'etichette' },
            ...(urgenti.has(pianta.id) ? [etichetta('Salute', 'salute')] : []),
            etichetta(pianta.gruppo),
            ...(n ? [etichetta(`${n} attività`, 'info')] : []),
          ),
        ),
      ),
    );
    return { pianta, voce };
  });

  function aggiorna(): void {
    const visibili = carte.filter(
      ({ pianta }) =>
        pianta.archiviata === archiviate.checked && contiene(pianta.nome, ricerca.value),
    );
    griglia.replaceChildren(...visibili.map((c) => c.voce));
    if (!visibili.length) {
      griglia.append(el('li', { textContent: 'Nessuna pianta trovata.' }));
    }
  }

  ricerca.oninput = aggiorna;
  archiviate.onchange = aggiorna;
  aggiorna();

  return el(
    'section',
    {},
    intestazione,
    el('div', { className: 'ricerca' }, icona('cerca'), ricerca),
    griglia,
    el('label', { className: 'spunta' }, archiviate, 'Mostra le archiviate'),
  );
}
