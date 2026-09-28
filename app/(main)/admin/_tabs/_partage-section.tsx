'use client';

import { useEffect, useState } from 'react';
import { Save, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';

/**
 * **Sharing** (0.20.1, lot 4) — the maximum number of recipients of one
 * shared item in Stalwart (`Sharing.maxShares`): files, calendars, address
 * books. Read and written as the signed-in account; without the rights, it
 * is set with Stalwart's own administrator.
 */
const MESSAGES: Record<string, string> = {
  sans_session: 'No Stalwart session',
  sans_droit: 'Not allowed for this account — set it with the Stalwart administrator',
  valeur_invalide: 'Invalid value',
  refuse: 'Refused by Stalwart',
  indisponible: 'Stalwart unreachable',
};

export function PartageSection() {
  const [actuel, setActuel] = useState<number | null>(null);
  const [saisie, setSaisie] = useState('');
  const [bornes, setBornes] = useState({ min: 1, max: 1000 });
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await apiFetch('/api/admin/partage');
      const data = (await res.json().catch(() => ({}))) as { maxShares?: number; min?: number; max?: number; error?: string };
      if (!res.ok || data.maxShares === undefined) return setErreur(data.error ?? 'indisponible');
      setActuel(data.maxShares);
      setSaisie(String(data.maxShares));
      setBornes({ min: data.min ?? 1, max: data.max ?? 1000 });
    })();
  }, []);

  async function enregistrer() {
    setEnCours(true);
    setErreur(null);
    const res = await apiFetch('/api/admin/partage', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxShares: Number(saisie) }),
    });
    const data = (await res.json().catch(() => ({}))) as { maxShares?: number; error?: string };
    if (res.ok && data.maxShares !== undefined) setActuel(data.maxShares);
    else setErreur(data.error ?? 'indisponible');
    setEnCours(false);
  }

  const change = actuel !== null && saisie !== String(actuel);

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <label htmlFor="partage-max" className="me-auto text-sm font-medium text-foreground" title="Stalwart Sharing.maxShares">
        Maximum recipients per shared item
      </label>
      <input
        id="partage-max"
        type="number"
        min={bornes.min}
        max={bornes.max}
        value={saisie}
        disabled={actuel === null}
        onChange={(e) => setSaisie(e.target.value)}
        className="w-24 h-9 rounded-md border border-input bg-background px-3 text-sm tabular-nums"
      />
      {change && (
        <button
          onClick={enregistrer}
          disabled={enCours}
          className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save
        </button>
      )}
      {erreur && <p className="basis-full text-xs text-destructive">{MESSAGES[erreur] ?? MESSAGES.indisponible}</p>}
    </div>
  );
}
