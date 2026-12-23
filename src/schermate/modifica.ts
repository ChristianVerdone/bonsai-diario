import { salvaPianta, type Database } from '../db/database';
import { GRUPPI, type Gruppo } from '../db/tipi';
import { el } from '../ui/dom';
import { messaggioSalvataggio } from '../ui/errori';
import { testata } from '../ui/testata';
import { slugLibero } from '../ui/testo';

const ASPETTI = [
  'Esposizione',
  'Inverno',
  'Annaffiatura',
  'Concimazione',
  'Potatura',
  'Filatura',
  'Defogliazione',
  'Rinvaso',
  'Parassiti',
];

export async function moduloPianta(db: Database, id?: string): Promise<HTMLElement> {
  const pianta = id ? await db.get('piante', id) : undefined;
  if (id && !pianta) {
    return el('section', {}, el('h1', { textContent: 'Pianta non trovata' }));
  }

  const campo = (value = '', required = false) => el('input', { value, required });
  const area = (value = '') => el('textarea', { value, rows: 3 });
  const etichetta = (nome: string, controllo: HTMLElement) =>
    el('label', {}, nome, controllo);

  const nome = campo(pianta?.nome, true);
  const specie = campo(pianta?.specie);
  const stile = campo(pianta?.stile);
  const vaso = campo(pianta?.vaso);
  const styling = area(pianta?.obiettiviStyling);
  const note = area(pianta?.note);
  const gruppo = el(
    'select',
    {},
    ...GRUPPI.map((g) => el('option', { value: g, textContent: g })),
  );
  gruppo.value = pianta?.gruppo ?? 'latifoglia';

  const aspetti = [...new Set([...ASPETTI, ...Object.keys(pianta?.cura ?? {})])];
  const cura = aspetti.map((a) => [a, area(pianta?.cura?.[a])] as const);
  const errore = el('p', { className: 'avviso', hidden: true, role: 'alert' });

  async function salva(): Promise<void> {
    const occupati = new Set((await db.getAll('piante')).map((p) => p.slug));
    const curaPiena = cura
      .map(([aspetto, controllo]) => [aspetto, controllo.value.trim()] as const)
      .filter(([, valore]) => valore);
    const salvata = await salvaPianta(
      db,
      {
        slug: pianta?.slug ?? slugLibero(nome.value, occupati),
        nome: nome.value.trim(),
        specie: specie.value.trim(),
        stile: stile.value.trim() || undefined,
        gruppo: gruppo.value as Gruppo,
        vaso: vaso.value.trim() || undefined,
        obiettiviStyling: styling.value.trim() || undefined,
        cura: curaPiena.length ? Object.fromEntries(curaPiena) : undefined,
        note: note.value.trim() || undefined,
        fotoRiferimentoId: pianta?.fotoRiferimentoId,
        archiviata: pianta?.archiviata ?? false,
      },
      pianta?.id,
    );
    location.hash = `#/piante/${salvata.id}`;
  }

  const modulo = el(
    'form',
    {
      onsubmit: (evento: Event) => {
        evento.preventDefault();
        salva().catch((e: unknown) => {
          errore.hidden = false;
          errore.textContent = messaggioSalvataggio(e);
        });
      },
    },
    etichetta('Nome', nome),
    etichetta('Specie', specie),
    etichetta('Stile', stile),
    etichetta('Gruppo', gruppo),
    etichetta('Vaso attuale', vaso),
    etichetta('Obiettivi di styling', styling),
    el(
      'details',
      {},
      el('summary', { icona: 'goccia', textContent: 'Cura di coltivazione' }),
      ...cura.map(([aspetto, controllo]) => etichetta(aspetto, controllo)),
    ),
    etichetta('Note', note),
    errore,
    el('button', { type: 'submit', icona: 'fatto', textContent: 'Salva' }),
    el('a', {
      href: pianta ? `#/piante/${pianta.id}` : '#/piante',
      className: 'link',
      icona: 'chiudi',
      textContent: 'Annulla',
    }),
  );

  return el(
    'section',
    {},
    pianta
      ? testata(`#/piante/${pianta.id}`, pianta.nome)
      : testata('#/piante', 'Piante'),
    el('h1', { textContent: pianta ? 'Modifica' : 'Nuova pianta' }),
    modulo,
  );
}
