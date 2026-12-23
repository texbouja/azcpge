'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Save, Trash2, Pencil } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { formatFileSize } from '@/lib/utils';
import type { Module } from '@/lib/sis/module-plafonds';
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { CopiesDesDevoirs } from './_copies-section';

/**
 * **Limits** — the pages of a scan, and the storage ceilings (0.10.4, lot 5),
 * for the application administrator only: per status, per person, who is
 * near, who was refused. Two values each: the app quota (Files and LMS, mail
 * excluded) and the Stalwart ceiling (mail included). Settings › SIS ›
 * *Limites* shows them to everyone, read-only.
 */
const MO = 1048576;
const versMo = (o: number | null) => (o === null ? '' : String(Math.round(o / MO)));
const versOctets = (mo: string) => (mo.trim() === '' ? null : Math.round(Number(mo) * MO));

const MESSAGES: Record<string, string> = {
  sans_session: 'No socle session',
  Introuvable: 'Application administrator only',
  valeur_invalide: 'Invalid value',
  valeur_requise: 'Both values required',
  plafond_sous_quota: 'Ceiling below quota',
  pages_invalides: 'From 1 to 20 pages',
  personne_inconnue: 'Unknown person',
  indisponible: 'Unavailable',
};
const STATUTS: Record<string, string> = { eleve: 'Students', enseignant: 'Teachers' };
const PORTES: Record<string, string> = { files: 'Files', webdav: 'WebDAV', wopi: 'Office', lms: 'LMS' };

const champ = 'w-24 h-9 rounded-md border border-input bg-background px-2 text-sm tabular-nums';
const bouton = 'inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-border rounded-lg">
      <div className="px-4 py-3 border-b border-border bg-muted/30">
        <h2 className="text-sm font-medium text-foreground">{title}</h2>
      </div>
      <div className="divide-y divide-border">{children}</div>
    </div>
  );
}

/** `300000 + 800000 > 1000000` → `293 KB + 781 KB > 977 KB`. */
function detail(d: string) {
  return d.replace(/\d+/g, (n) => formatFileSize(Number(n)));
}

function Statut({ statut, valeurs, onSave }: { statut: string; valeurs: { quota: number | null; plafond: number | null }; onSave: (q: number | null, p: number | null) => Promise<boolean> }) {
  const [q, setQ] = useState(versMo(valeurs.quota));
  const [p, setP] = useState(versMo(valeurs.plafond));
  const [enCours, setEnCours] = useState(false);
  useEffect(() => { setQ(versMo(valeurs.quota)); setP(versMo(valeurs.plafond)); }, [valeurs.quota, valeurs.plafond]);
  const change = q !== versMo(valeurs.quota) || p !== versMo(valeurs.plafond);
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="me-auto text-sm font-medium">{STATUTS[statut]}</span>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Files and LMS, mail excluded">
        Quota <input type="number" min={1} value={q} onChange={(e) => setQ(e.target.value)} className={champ} /> MB
      </label>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Stalwart, mail included">
        Ceiling <input type="number" min={1} value={p} onChange={(e) => setP(e.target.value)} className={champ} /> MB
      </label>
      {change && (
        <button className={bouton} disabled={enCours} onClick={async () => { setEnCours(true); await onSave(versOctets(q), versOctets(p)); setEnCours(false); }}>
          {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save
        </button>
      )}
    </div>
  );
}

/** The pages of a scan: one value, for everyone. */
function PagesDUnScan({ onErreur }: { onErreur: (e: string | null) => void }) {
  const [valeur, setValeur] = useState<number | null>(null);
  const [saisie, setSaisie] = useState('');
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch('/api/admin/centre');
      const data = (await res.json().catch(() => ({}))) as { scanPagesMax?: number; error?: string };
      if (!res.ok || typeof data.scanPagesMax !== 'number') return onErreur(data.error ?? 'indisponible');
      setValeur(data.scanPagesMax);
      setSaisie(String(data.scanPagesMax));
    })();
  }, [onErreur]);

  const enregistrer = async () => {
    setEnCours(true);
    onErreur(null);
    const res = await apiFetch('/api/admin/centre', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scanPagesMax: Number(saisie) }) });
    const data = (await res.json().catch(() => ({}))) as { scanPagesMax?: number; error?: string };
    setEnCours(false);
    if (!res.ok || typeof data.scanPagesMax !== 'number') return onErreur(data.error ?? 'indisponible');
    setValeur(data.scanPagesMax);
    setSaisie(String(data.scanPagesMax));
  };

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="me-auto text-sm font-medium">Pages per scan</span>
      <input type="number" min={1} max={20} value={saisie} disabled={valeur === null} onChange={(e) => setSaisie(e.target.value)} className={champ} />
      {valeur !== null && saisie !== String(valeur) && (
        <button className={bouton} disabled={enCours} onClick={() => void enregistrer()}>
          {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save
        </button>
      )}
    </div>
  );
}

export function PlafondsTab() {
  const [module, setModule] = useState<Module | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [aligne, setAligne] = useState<number | null>(null);
  const [saisie, setSaisie] = useState({ adresse: '', quota: '', plafond: '' });
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    const res = await apiFetch('/api/admin/plafonds');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setErreur((data as { error?: string }).error ?? 'indisponible');
    setModule(data as Module);
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  async function poser(corps: Record<string, unknown>): Promise<boolean> {
    setErreur(null);
    const res = await apiFetch('/api/admin/plafonds', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    const data = (await res.json().catch(() => ({}))) as { error?: string; alignes?: number | null };
    if (!res.ok) {
      setErreur(data.error ?? 'indisponible');
      return false;
    }
    setAligne(data.alignes ?? null);
    await charger();
    return true;
  }

  if (!module) {
    return erreur ? <p className="text-sm text-destructive">{MESSAGES[erreur] ?? MESSAGES.indisponible}</p> : <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />;
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog {...confirmation} />
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold text-foreground">Limits</h1>
        {aligne !== null && <span className="text-xs text-muted-foreground tabular-nums" title="Stalwart accounts updated">{aligne} aligned</span>}
      </div>
      {erreur && <p className="text-sm text-destructive">{MESSAGES[erreur] ?? MESSAGES.indisponible}</p>}

      <Section title="Scan">
        <PagesDUnScan onErreur={setErreur} />
      </Section>

      <Section title="Storage by status">
        {(['eleve', 'enseignant'] as const).map((s) => (
          <Statut key={s} statut={s} valeurs={module.parStatut[s]} onSave={(quota, plafond) => poser({ statut: s, quota, plafond })} />
        ))}
      </Section>

      <Section title="Marked scripts">
        <CopiesDesDevoirs onErreur={setErreur} />
      </Section>

      <Section title="Storage per person">
        <form
          className="flex flex-wrap items-center gap-3 px-4 py-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setEnCours(true);
            if (await poser({ adresse: saisie.adresse, quota: versOctets(saisie.quota), plafond: versOctets(saisie.plafond) })) setSaisie({ adresse: '', quota: '', plafond: '' });
            setEnCours(false);
          }}
        >
          <input type="email" required placeholder="name@domain" value={saisie.adresse} onChange={(e) => setSaisie({ ...saisie, adresse: e.target.value })} className="me-auto min-w-0 flex-1 basis-48 h-9 rounded-md border border-input bg-background px-3 text-sm" />
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Files and LMS, mail excluded">
            Quota <input type="number" min={1} value={saisie.quota} onChange={(e) => setSaisie({ ...saisie, quota: e.target.value })} className={champ} /> MB
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Stalwart, mail included">
            Ceiling <input type="number" min={1} value={saisie.plafond} onChange={(e) => setSaisie({ ...saisie, plafond: e.target.value })} className={champ} /> MB
          </label>
          <button type="submit" className={bouton} disabled={enCours || (!saisie.quota && !saisie.plafond)}>
            {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Set
          </button>
        </form>
        {module.propres.map((p) => (
          <div key={p.adresse} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
            <span className="me-auto min-w-0">
              <span className="font-medium">{p.nom}</span> <span className="text-xs text-muted-foreground">{p.adresse}</span>
            </span>
            <span className="tabular-nums" title="Quota">{p.quota === null ? '—' : formatFileSize(p.quota)}</span>
            <span className="tabular-nums text-muted-foreground" title="Ceiling">{p.plafond === null ? '—' : formatFileSize(p.plafond)}</span>
            <span className="text-xs text-muted-foreground tabular-nums" title={p.posePar}>{p.poseLe}</span>
            <button type="button" title="Edit" className="p-1.5 rounded hover:bg-muted" onClick={() => setSaisie({ adresse: p.adresse, quota: versMo(p.quota), plafond: versMo(p.plafond) })}>
              <Pencil className="w-4 h-4" />
            </button>
            <button type="button" title="Remove" className="p-1.5 rounded hover:bg-muted text-destructive" onClick={async () => {
              if (await demander({ title: 'Remove', message: p.adresse, confirmText: 'Remove', variant: 'destructive' })) void poser({ adresse: p.adresse, quota: null, plafond: null });
            }}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </Section>

      <Section title="Near or over quota">
        {module.approchent.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">—</p>}
        {module.approchent.map((a) => (
          <div key={a.adresse} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
            <span className="me-auto min-w-0">
              <span className="font-medium">{a.nom}</span> <span className="text-xs text-muted-foreground">{STATUTS[a.statut ?? ''] ?? a.statut}</span>
            </span>
            <span className="tabular-nums">{formatFileSize(a.utilise)} / {formatFileSize(a.quota)}</span>
            <span className={`tabular-nums font-medium ${a.utilise >= a.quota ? 'text-destructive' : 'text-warning'}`}>{Math.round((a.utilise / a.quota) * 100)}%</span>
            <span className="text-xs text-muted-foreground tabular-nums" title="Measured">{a.mesureeLe}</span>
          </div>
        ))}
      </Section>

      <Section title="Refused — 30 days">
        {module.refus.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">—</p>}
        {module.refus.map((r, i) => (
          <div key={`${r.adresse}-${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
            <span className="text-xs text-muted-foreground tabular-nums">{r.quand}</span>
            <span className="me-auto min-w-0 font-medium">{r.nom}</span>
            <span className="text-xs">{PORTES[r.porte] ?? r.porte}</span>
            <span className="tabular-nums text-muted-foreground" title="Used + requested > quota">{detail(r.detail)}</span>
          </div>
        ))}
      </Section>
    </div>
  );
}
