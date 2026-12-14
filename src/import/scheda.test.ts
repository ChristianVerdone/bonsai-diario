import { describe, expect, it } from 'vitest';
import { leggiRegole, leggiScheda } from './scheda';

// Scheda inventata, con la stessa struttura di quelle vere.
const SCHEDA = `# Olmo di prova

## Dati

| Voce | Valore |
|---|---|
| Specie | Olmo |
| Stile | Eretto |
| Vaso attuale | Tondo, Ø 10 cm |

## Piano di rinvaso 2027

| Voce | Valore |
|---|---|
| Periodo | Fine febbraio-marzo, quando le gemme si gonfiano |
| Vaso nuovo | Rettangolare di prova |
| Acquisto | Negozio inventato |
| Riduzione del volume di radici | 30% |

## Cura di coltivazione

| Aspetto | Indicazioni |
|---|---|
| Esposizione | Al sole. |

Fonti: [Guida](https://example.com).

## Piano degli interventi

| Anno | Periodo | Intervento |
|---|---|---|
| 2027 | Fine febbraio-marzo | Rinvaso nel vaso nuovo. Nessuna potatura pesante. |
| 2027-2028 | Inverno, a pianta spoglia | Prima filatura. |
| 2029 | Aprile o piena estate | Rinvaso successivo. |

## Vaso definitivo

Ovale non smaltato.

## Styling

Obiettivi da definire.

## Diario

| Data | Intervento | Note | Foto |
|---|---|---|---|
| 2026-12-01 | Acquisto del vaso | Negozio inventato |  |

## Ispirazioni

Nessuna per ora.
`;

const opzioni = {
  creaId: (chiave: string) => chiave,
  adesso: '2026-12-14T10:00:00.000Z',
};

describe('leggiScheda', () => {
  const r = leggiScheda(SCHEDA, 'olmo-di-prova', opzioni);

  it('legge dati, cura, styling e note', () => {
    expect(r.pianta).toMatchObject({
      slug: 'olmo-di-prova',
      nome: 'Olmo di prova',
      specie: 'Olmo',
      stile: 'Eretto',
      vaso: 'Tondo, Ø 10 cm',
      gruppo: 'latifoglia',
      obiettiviStyling: 'Obiettivi da definire.',
      cura: { Esposizione: 'Al sole.', Fonti: 'Guida.' },
      archiviata: false,
    });
    expect(r.pianta.note).toContain('Vaso definitivo: Ovale non smaltato.');
    expect(r.pianta.note).not.toContain('Ispirazioni');
  });

  it('mette piano di rinvaso e condizione nel rinvaso del primo anno', () => {
    const rinvaso = r.attivita[0]!;
    expect(rinvaso).toMatchObject({
      tipo: 'rinvaso',
      titolo: 'Rinvaso nel vaso nuovo',
      finestraInizio: '2027-02-20',
      finestraFine: '2027-03-31',
      condizione: 'quando le gemme si gonfiano',
      priorita: 2,
      stato: 'da-fare',
      origine: 'importata',
    });
    expect(rinvaso.dettagli).toContain('Riduzione del volume di radici: 30%');
    expect(rinvaso.dettagli).not.toContain('Negozio');
  });

  it('segnala i periodi ambigui e li conserva nelle note', () => {
    expect(r.attivita).toHaveLength(2);
    expect(r.daRivedere).toEqual([
      {
        pianta: 'olmo-di-prova',
        testo: '2029, Aprile o piena estate: Rinvaso successivo.',
      },
    ]);
    expect(r.pianta.note).toContain('Rinvaso successivo.');
  });

  it('legge il diario', () => {
    expect(r.interventi).toEqual([
      expect.objectContaining({
        data: '2026-12-01',
        tipo: 'acquisto',
        descrizione: 'Acquisto del vaso',
        note: 'Negozio inventato',
        piantaId: r.pianta.id,
      }),
    ]);
  });

  it('dà gli stessi id a ogni esecuzione', () => {
    const di_nuovo = leggiScheda(SCHEDA, 'olmo-di-prova', opzioni);
    expect(di_nuovo).toEqual(r);
    const id = [r.pianta, ...r.attivita, ...r.interventi].map((x) => x.id);
    expect(new Set(id).size).toBe(id.length);
  });
});

describe('leggiRegole', () => {
  it('divide in frasi il paragrafo delle regole', () => {
    const readme = `# X\n\n## Regole comuni per i rinvasi\n\nPrima regola. Seconda regola, con Ø 2,5 cm.\n\n## Altro\n\nNo.`;
    expect(leggiRegole(readme)).toEqual([
      'Prima regola.',
      'Seconda regola, con Ø 2,5 cm.',
    ]);
  });
});
