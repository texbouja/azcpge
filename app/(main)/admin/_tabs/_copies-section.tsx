'use client';

import { useCallback, useEffect, useState } from 'react';
import { FileX, Loader2, Save, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { formatFileSize } from '@/lib/utils';
import type { DevoirAvecCopies } from '@/lib/lms/budget-des-copies';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useConfirmDialog } from '@/hooks/use-confirm-dialog';

/**
 * **Marked scripts** (0.99, lots 7 to 9) — who is notified of a new test,
 * the centre's storage budget for the
 * scans and marked scripts of every test, and the tests that hold some. The
 * administrator deletes a test's files on purpose, without access to its
 * shared space; its mark sheet stays, and its links say the file is gone.
 * The originals of marked scripts, kept to mark them again, go on their own
 * once the marking is closed.
 */
const MO = 1048576;
const champ = 'w-24 h-9 rounded-md border border-input bg-background px-2 text-sm tabular-nums';
const bouton = 'inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50';

interface Etat {
  budget: number | null;
  avis: string[];
  poids: number;
  devoirs: DevoirAvecCopies[];
}

export function CopiesDesDevoirs({ onErreur }: { onErreur: (e: string | null) => void }) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [saisie, setSaisie] = useState('');
  const [avis, setAvis] = useState('');
  const [enCours, setEnCours] = useState<string | null>(null);
  const { dialogProps, confirm } = useConfirmDialog();

  const charger = useCallback(async () => {
    const res = await apiFetch('/api/admin/copies');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return onErreur((data as { error?: string }).error ?? 'indisponible');
    setEtat(data as Etat);
    setSaisie((data as Etat).budget === null ? '' : String(Math.round((data as Etat).budget! / MO)));
    setAvis((data as Etat).avis.join(', '));
  }, [onErreur]);
  useEffect(() => { void charger(); }, [charger]);

  if (!etat) return <div className="px-4 py-3"><Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /></div>;
  const change = saisie !== (etat.budget === null ? '' : String(Math.round(etat.budget / MO)));
  const avisChange = avis !== etat.avis.join(', ');
  const part = etat.budget ? Math.min(1, etat.poids / etat.budget) : 0;

  const poser = async (quoi: 'budget' | 'avis') => {
    setEnCours(quoi);
    onErreur(null);
    const corps = quoi === 'budget' ? { budget: Math.round(Number(saisie) * MO) } : { avis };
    const res = await apiFetch('/api/admin/copies', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    setEnCours(null);
    if (!res.ok) return onErreur(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'indisponible');
    await charger();
  };

  const supprimer = async (d: DevoirAvecCopies, originaux: boolean) => {
    const ok = await confirm({
      title: originaux ? 'Delete originals' : 'Delete scripts',
      message: originaux
        ? `${d.titre}${d.espace ? ` — ${d.espace}` : ''} · ${d.originaux} · ${formatFileSize(d.octetsOriginaux)}`
        : `${d.titre}${d.espace ? ` — ${d.espace}` : ''} · ${d.corrigees + d.enAttente} · ${formatFileSize(d.octets)}`,
      confirmText: 'Delete',
      variant: 'destructive',
    });
    if (!ok) return;
    setEnCours(originaux ? `${d.id}:originaux` : d.id);
    onErreur(null);
    const res = await apiFetch(`/api/admin/copies?publication=${encodeURIComponent(d.id)}${originaux ? '&originaux=1' : ''}`, { method: 'DELETE' });
    setEnCours(null);
    if (!res.ok) return onErreur(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'indisponible');
    await charger();
  };

  return (
    <>
      <ConfirmDialog {...dialogProps} />
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="me-auto text-sm font-medium">Budget</span>
        <span className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground" title="Used / budget">
          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
            <span className={`block h-full rounded-full ${part >= 0.8 ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${Math.round(part * 100)}%` }} />
          </span>
          {formatFileSize(etat.poids)}
        </span>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Scans and marked scripts of every test">
          <input type="number" min={1} value={saisie} onChange={(e) => setSaisie(e.target.value)} className={champ} /> MB
        </label>
        {change && (
          <button className={bouton} disabled={enCours !== null} onClick={() => void poser('budget')}>
            {enCours === 'budget' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="me-auto text-sm font-medium">New test notice</span>
        <input
          type="text"
          value={avis}
          onChange={(e) => setAvis(e.target.value)}
          placeholder="—"
          title="Addresses notified when a test is added to a shared space"
          aria-label="New test notice"
          className="h-9 w-full sm:w-72 rounded-md border border-input bg-background px-2 text-sm"
        />
        {avisChange && (
          <button className={bouton} disabled={enCours !== null} onClick={() => void poser('avis')}>
            {enCours === 'avis' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
        )}
      </div>
      {etat.devoirs.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">—</p>}
      {etat.devoirs.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
          <span className="me-auto min-w-0 font-medium">
            {d.titre}
            {d.espace && <span className="ms-2 text-xs font-normal text-muted-foreground">{d.espace}</span>}
          </span>
          <span className="text-xs tabular-nums text-muted-foreground" title="Marked · waiting · originals">
            {d.corrigees} · {d.enAttente} · {d.originaux}
          </span>
          <span className="w-20 text-right text-xs tabular-nums text-muted-foreground" title={d.dernierDepot ? `Last upload ${d.dernierDepot.slice(0, 10)}` : undefined}>
            {d.supprimees ? 'Deleted' : formatFileSize(d.octets)}
          </span>
          <button
            type="button"
            onClick={() => void supprimer(d, true)}
            disabled={enCours !== null || !d.originaux}
            title={d.originaux ? `Delete originals · ${d.originaux} · ${formatFileSize(d.octetsOriginaux)}` : 'Delete originals'}
            aria-label="Delete originals"
            className="rounded-md p-1.5 text-destructive hover:bg-destructive/10 disabled:opacity-30"
          >
            {enCours === `${d.id}:originaux` ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => void supprimer(d, false)}
            disabled={enCours !== null || d.supprimees}
            title="Delete scripts"
            aria-label="Delete scripts"
            className="rounded-md p-1.5 text-destructive hover:bg-destructive/10 disabled:opacity-30"
          >
            {enCours === d.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          </button>
        </div>
      ))}
    </>
  );
}
