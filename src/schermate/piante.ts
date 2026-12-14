import type { Database } from '../db/database';
import { el } from '../ui/dom';
import { contiene } from '../ui/testo';

export async function elencoPiante(db: Database): Promise<HTMLElement> {
  const [piante, attivita] = await Promise.all([
    db.getAll('piante'),
    db.getAll('attivita'),
  ]);
  piante.sort((a, b) => a.nome.localeCompare(b.nome, 'it'));

  const aperte = new Map<string, number>();
  for (const a of attivita) {
    if (a.stato === 'da-fare' || a.stato === 'rimandata') {
      aperte.set(a.piantaId, (aperte.get(a.piantaId) ?? 0) + 1);
    }
  }

  const nuova = el('a', {
    href: '#/piante/nuova',
    className: 'pulsante',
    textContent: 'Nuova pianta',
  });

  if (!piante.length) {
    return el(
      'section',
      {},
      el('h1', { textContent: 'Piante' }),
      el('p', { textContent: 'Non ci sono ancora piante.' }),
      el('a', {
        href: '#/importa',
        className: 'pulsante',
        textContent: 'Importa le schede',
      }),
      nuova,
    );
  }

  const ricerca = el('input', {
    type: 'search',
    placeholder: 'Cerca per nome',
    ariaLabel: 'Cerca per nome',
  });
  const archiviate = el('input', { type: 'checkbox' });
  const griglia = el('ul', { className: 'griglia' });

  function aggiorna(): void {
    const visibili = piante.filter(
      (p) => p.archiviata === archiviate.checked && contiene(p.nome, ricerca.value),
    );
    griglia.replaceChildren(
      ...visibili.map((p) => {
        const n = aperte.get(p.id) ?? 0;
        return el(
          'li',
          {},
          el(
            'a',
            { href: `#/piante/${p.id}`, className: 'scheda' },
            el('strong', { textContent: p.nome }),
            el('span', {
              textContent: n === 1 ? '1 attività aperta' : `${n} attività aperte`,
            }),
          ),
        );
      }),
    );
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
    el('h1', { textContent: 'Piante' }),
    ricerca,
    el('label', { className: 'spunta' }, archiviate, 'Mostra le archiviate'),
    griglia,
    nuova,
  );
}
