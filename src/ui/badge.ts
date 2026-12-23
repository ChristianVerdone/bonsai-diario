// Numero sull'icona: le attività con la finestra aperta (§8).
import type { Database } from '../db/database';
import { agenda } from '../diario/agenda';
import { dataLocale } from '../foto/linea';

export const badgeDisponibile = () => 'setAppBadge' in navigator;

export async function aggiornaBadge(db: Database): Promise<void> {
  if (!badgeDisponibile()) return;
  const [attivita, piante] = await Promise.all([
    db.getAll('attivita'),
    db.getAll('piante'),
  ]);
  const { aperte } = agenda(attivita, piante, dataLocale());
  // Con zero il numero sparisce.
  await navigator.setAppBadge(aperte.length);
}
