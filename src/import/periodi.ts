// Conversione dei periodi stagionali in finestre di date (tabella in docs/formato-dati.md).

type Giorno = [mese: number, giorno: number | 'fine'];

const PERIODI: Record<string, [da: Giorno, a: Giorno]> = {
  marzo: [
    [3, 1],
    [3, 31],
  ],
  aprile: [
    [4, 1],
    [4, 30],
  ],
  'fine febbraio-marzo': [
    [2, 20],
    [3, 31],
  ],
  'maggio-giugno': [
    [5, 1],
    [6, 30],
  ],
  'maggio-agosto': [
    [5, 1],
    [8, 31],
  ],
  primavera: [
    [3, 1],
    [5, 31],
  ],
  'tarda primavera': [
    [5, 1],
    [6, 15],
  ],
  estate: [
    [6, 1],
    [8, 31],
  ],
  'primavera-estate': [
    [3, 1],
    [8, 31],
  ],
  'fine inverno': [
    [2, 1],
    [3, 15],
  ],
  "tutto l'anno": [
    [1, 1],
    [12, 31],
  ],
  inverno: [
    [12, 1],
    [2, 'fine'],
  ],
  'autunno-inverno': [
    [9, 1],
    [2, 'fine'],
  ],
  'ottobre-aprile': [
    [10, 1],
    [4, 30],
  ],
};

export type Finestra = { inizio: string; fine: string; condizione?: string };

function dataIso(anno: number, [mese, giorno]: Giorno): string {
  // Il giorno 0 del mese successivo è l'ultimo del mese.
  const g = giorno === 'fine' ? new Date(Date.UTC(anno, mese, 0)).getUTCDate() : giorno;
  return `${anno}-${String(mese).padStart(2, '0')}-${String(g).padStart(2, '0')}`;
}

/** Restituisce null se il periodo va deciso a mano. */
export function finestra(anno: string, periodo: string): Finestra | null {
  const anni = /^(\d{4})(?:-(\d{4}))?$/.exec(anno.trim());
  const [nome = '', ...resto] = periodo.split(',');
  const chiave = nome.trim().toLowerCase().replace(/’/g, "'");
  const regola = PERIODI[chiave];
  if (!anni || !regola) return null;

  const [da, a] = regola;
  const primo = Number(anni[1]);
  const aCavallo = da[0] > a[0];
  let ultimo = aCavallo ? primo + 1 : primo;

  if (anni[2]) {
    const secondo = Number(anni[2]);
    const continua =
      (aCavallo && secondo === primo + 1) ||
      (chiave === "tutto l'anno" && secondo > primo);
    if (!continua) return null;
    ultimo = secondo;
  }

  const condizione = resto.join(',').trim();
  return {
    inizio: dataIso(primo, da),
    fine: dataIso(ultimo, a),
    ...(condizione && { condizione }),
  };
}
