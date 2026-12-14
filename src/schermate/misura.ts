// Modulo di una misura (§4): almeno un valore, virgola accettata.
import type { Database } from '../db/database';
import { salvaMisura } from '../db/diario';
import type { Misura, Pianta } from '../db/tipi';
import { CAMPI_MISURA, leggiNumero, type CampoMisura } from '../diario/misure';
import { dataLocale } from '../foto/linea';
import { el } from '../ui/dom';
import { etichettato, menu } from '../ui/foto';
import { ErroreModulo, modulo, nonTrovato, vai } from '../ui/modulo';
import { apriSezione } from './pianta';

export const SALUTE = {
  1: '1 · molto male',
  2: '2 · male',
  3: '3 · così così',
  4: '4 · bene',
  5: '5 · molto bene',
};

export async function nuovaMisura(db: Database, piantaId: string): Promise<HTMLElement> {
  const pianta = await db.get('piante', piantaId);
  if (!pianta) return nonTrovato('Pianta non trovata');
  return moduloMisura(db, pianta);
}

export async function modificaMisura(db: Database, id: string): Promise<HTMLElement> {
  const misura = await db.get('misure', id);
  const pianta = misura && (await db.get('piante', misura.piantaId));
  if (!misura || !pianta) return nonTrovato('Misura non trovata');
  return moduloMisura(db, pianta, misura);
}

function moduloMisura(db: Database, pianta: Pianta, misura?: Misura): HTMLElement {
  const data = el('input', {
    type: 'date',
    required: true,
    value: misura?.data ?? dataLocale(),
  });
  // Testo e non "number": con la virgola italiana iOS restituirebbe un campo vuoto.
  const campi = Object.entries(CAMPI_MISURA).map(([chiave, { nome, unita }]) => {
    const campo = chiave as CampoMisura;
    const valore = misura?.[campo];
    const input = el('input', {
      inputMode: 'decimal',
      autocomplete: 'off',
      value: valore === undefined ? '' : String(valore).replace('.', ','),
    });
    return { campo, nome, input, riga: etichettato(`${nome} (${unita})`, input) };
  });
  const salute = menu(SALUTE, String(misura?.salute ?? ''), 'Non valutata');
  const note = el('textarea', { rows: 3, value: misura?.note ?? '' });
  const torna = () => {
    apriSezione('misure');
    vai(`#/piante/${pianta.id}`);
  };

  return modulo({
    indietro: [`#/piante/${pianta.id}`, pianta.nome],
    titolo: misura ? 'Misura' : 'Nuova misura',
    campi: [
      etichettato('Data', data),
      ...campi.map((c) => c.riga),
      etichettato('Salute', salute),
      etichettato('Note', note),
    ],
    salva: async () => {
      const valori: Partial<Record<CampoMisura, number>> = {};
      for (const { campo, nome, input } of campi) {
        const numero = leggiNumero(input.value);
        if (Number.isNaN(numero)) {
          throw new ErroreModulo(`${nome}: scrivi un numero maggiore di zero.`);
        }
        if (numero !== undefined) valori[campo] = numero;
      }
      const testo = note.value.trim() || undefined;
      if (!Object.keys(valori).length && !salute.value && !testo) {
        throw new ErroreModulo('Scrivi almeno una misura, la salute o una nota.');
      }
      await salvaMisura(
        db,
        {
          ...valori,
          piantaId: pianta.id,
          data: data.value || dataLocale(),
          salute: (Number(salute.value) || undefined) as Misura['salute'],
          note: testo,
        },
        misura?.id,
      );
      torna();
    },
    elimina: misura && {
      domanda: 'Eliminare la misura?',
      testo: 'Non si può annullare.',
      esegui: async () => {
        await db.delete('misure', misura.id);
        torna();
      },
    },
  }).nodo;
}
