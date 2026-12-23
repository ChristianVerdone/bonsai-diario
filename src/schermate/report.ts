// La sezione "Report per Claude" di Esporta: scelte, stima e consegna dello ZIP.
import { aggiornaImpostazioni, leggiImpostazioni, type Database } from '../db/database';
import {
  creaReport,
  periodo,
  stimaReport,
  type EsitoReport,
  type OpzioniReport,
  type TipoPeriodo,
} from '../export/report';
import { dataLocale } from '../foto/linea';
import { consegna, megabyte } from '../ui/consegna';
import { formattaData } from '../ui/date';
import { el } from '../ui/dom';
import { icona } from '../ui/icone';

const SOGLIA = 30_000_000;

export function sezioneReport(db: Database): HTMLElement {
  const sezione = el(
    'div',
    {},
    el('h2', { icona: 'report', textContent: 'Report per Claude' }),
  );
  void costruisci(db, sezione).catch((errore: unknown) =>
    sezione.append(el('p', { className: 'avviso', textContent: String(errore) })),
  );
  return sezione;
}

async function costruisci(db: Database, sezione: HTMLElement): Promise<void> {
  const piante = (await db.getAll('piante')).sort((a, b) =>
    a.nome.localeCompare(b.nome, 'it'),
  );
  if (!piante.length) {
    sezione.append(el('p', { textContent: 'Aggiungi una pianta per creare il report.' }));
    return;
  }
  let { ultimoReport } = await leggiImpostazioni(db);

  const etichettaUltimo = () =>
    !ultimoReport
      ? 'Dall’ultimo report (mai fatto: 12 mesi)'
      : ultimoReport < dataLocale()
        ? `Dall’ultimo report (${formattaData(ultimoReport)})`
        : 'Dall’ultimo report (fatto oggi: 12 mesi)';
  const tipo = el(
    'select',
    {},
    el('option', { value: 'ultimo', textContent: etichettaUltimo() }),
    el('option', { value: 'anno', textContent: 'Ultimi 12 mesi' }),
    el('option', { value: 'intervallo', textContent: 'Da… a…' }),
  );
  const da = el('input', { type: 'date' });
  const a = el('input', { type: 'date', value: dataLocale() });
  const date = el(
    'div',
    { hidden: true },
    el('label', {}, 'Dal', da),
    el('label', {}, 'Al', a),
  );

  const righe = piante.map((p) => {
    const spunta = el('input', { type: 'checkbox', checked: !p.archiviata });
    const domanda = el('textarea', {
      rows: 2,
      placeholder: 'Domanda per Claude (facoltativa)',
      ariaLabel: `Domanda su ${p.nome}`,
    });
    const nodo = el(
      'div',
      {},
      el(
        'label',
        { className: 'spunta' },
        spunta,
        p.archiviata ? `${p.nome} (archiviata)` : p.nome,
      ),
      domanda,
    );
    return { id: p.id, spunta, domanda, nodo };
  });
  const titoloPiante = el('summary');
  const elencoPiante = el('details', {}, titoloPiante, ...righe.map((r) => r.nodo));
  const massimo = el('input', {
    type: 'number',
    min: '1',
    max: '50',
    value: '12',
    inputMode: 'numeric',
  });
  const stima = el('p', { className: 'tenue', ariaLive: 'polite' });
  const zona = el('div', { ariaLive: 'polite' });
  const prepara = el('button', {
    type: 'button',
    icona: 'report',
    textContent: 'Prepara report',
  });

  const opzioni = (): OpzioniReport => {
    const oggi = dataLocale();
    const scelte = righe.filter((r) => r.spunta.checked);
    return {
      periodo: periodo(tipo.value as TipoPeriodo, oggi, ultimoReport, da.value, a.value),
      piante: scelte.map((r) => r.id),
      massimo: Math.max(1, Math.floor(Number(massimo.value)) || 12),
      domande: Object.fromEntries(scelte.map((r) => [r.id, r.domanda.value])),
      oggi,
    };
  };

  // Il numero del giro scarta stime e file preparati con scelte ormai vecchie.
  let giro = 0;
  const scarta = () => {
    giro++;
    zona.replaceChildren();
  };

  async function aggiorna(): Promise<void> {
    scarta();
    date.hidden = tipo.value !== 'intervallo';
    const scelte = righe.filter((r) => r.spunta.checked).length;
    titoloPiante.replaceChildren(
      icona('foglia'),
      `Piante e domande (${scelte} di ${righe.length})`,
    );
    prepara.disabled = !scelte;
    const mio = giro;
    const { foto, byte } = await stimaReport(db, opzioni());
    if (mio !== giro) return;
    stima.className = byte > SOGLIA ? 'avviso' : 'tenue';
    stima.textContent =
      `${foto} foto, circa ${megabyte(byte)}.` +
      (byte > SOGLIA
        ? ' Potrebbe essere troppo grande per la chat: riduci le foto per pianta.'
        : '');
  }

  function pronto({ file, foto, saltate }: EsitoReport, oggi: string): void {
    zona.replaceChildren(
      el('p', { textContent: `${file.name}: ${foto} foto, ${megabyte(file.size)}.` }),
      ...(saltate.length
        ? [
            el('p', {
              className: 'avviso',
              textContent: `${saltate.length} foto non si sono potute leggere e non sono nel report: ${saltate
                .map((s) => `${s.piantaNome} (${formattaData(s.data)})`)
                .join(', ')}.`,
            }),
          ]
        : []),
      ...consegna(file, 'Report', async () => {
        await aggiornaImpostazioni(db, { ultimoReport: oggi });
        ultimoReport = oggi;
        tipo.options[0]!.textContent = etichettaUltimo();
      }),
      el('p', {
        className: 'tenue',
        textContent:
          'Carica il file in una chat con Claude. Il piano che ti risponde si importa qui sotto.',
      }),
    );
  }

  prepara.onclick = () => {
    const scelte = opzioni();
    const mio = giro;
    prepara.disabled = true;
    const stato = el('p', { textContent: 'Preparo il report…' });
    zona.replaceChildren(stato);
    creaReport(db, scelte, undefined, (fatte, totale) => {
      stato.textContent = `Foto ${fatte} di ${totale}…`;
    })
      .then((esito) => {
        if (mio === giro) pronto(esito, scelte.oggi);
      })
      .catch((errore: unknown) =>
        zona.replaceChildren(
          el('p', { className: 'avviso', role: 'alert', textContent: String(errore) }),
        ),
      )
      .finally(() => (prepara.disabled = !righe.some((r) => r.spunta.checked)));
  };

  // Le domande non cambiano la stima, ma il file già pronto sì.
  for (const r of righe) r.domanda.oninput = scarta;
  for (const campo of [tipo, da, a, massimo, ...righe.map((r) => r.spunta)]) {
    campo.onchange = () => void aggiorna();
  }

  sezione.append(
    el('p', {
      textContent: 'Un file con schede, diario e foto ridotte, da caricare in una chat.',
    }),
    el('label', {}, 'Periodo', tipo),
    date,
    elencoPiante,
    el('label', {}, 'Foto per pianta, al massimo', massimo),
    stima,
    prepara,
    zona,
    el(
      'p',
      {},
      el('a', {
        href: '#/importa',
        className: 'link',
        icona: 'importa',
        textContent: 'Importa il piano di Claude',
      }),
    ),
  );
  await aggiorna();
}
