'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Lock, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useConfirmDialog } from '@/hooks/use-confirm-dialog';
import { oublierLesNaturesLues } from '@/hooks/use-natures-du-temps';
import { estAjoutee, type ComportementDePeriode, type NatureDuTemps } from '@/lib/sis/natures';
import { cn } from '@/lib/utils';

/**
 * **Paramètres › Types et natures** (chantier 0.03.10) — à la direction et à
 * sisadmin@ : les *Types* de l'emploi du temps et les *Natures* de l'Agenda,
 * leur libellé, et ce qu'une période fait. Une nature du socle ne change que
 * de libellé ; une nature qu'une séance, une règle ou une période porte ne
 * s'efface pas — décochée, elle n'est plus proposée.
 */
type Ligne = Omit<NatureDuTemps, 'id' | 'rang'> & { id?: string; utilisee?: boolean };

const COMPORTEMENTS: ComportementDePeriode[] = ['pose', 'remplace', 'interrompt', 'rien'];

export function NaturesDuTempsSettings() {
  const t = useTranslations('settings.natures_du_temps');
  const { dialogProps, confirm } = useConfirmDialog();
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [nouvelle, setNouvelle] = useState('');
  const [etat, setEtat] = useState<'repos' | 'change' | 'en_cours' | 'fait' | 'echec'>('repos');
  const [refus, setRefus] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch('/api/sis/natures?utilisees=1', { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setLignes(((await r.json()) as { natures: Ligne[] }).natures) : setEtat('echec')))
      .catch(() => setEtat('echec'));
  }, []);

  const changer = (i: number, patch: Partial<Ligne>) => {
    setLignes((v) => v?.map((x, j) => (j === i ? { ...x, ...patch } : x)) ?? v);
    setEtat('change');
  };

  const libelleNeuf = nouvelle.trim();
  const pris = !!lignes?.some((x) => x.libelle.toLocaleLowerCase('fr') === libelleNeuf.toLocaleLowerCase('fr'));
  const ajouter = () => {
    if (!libelleNeuf || pris) return;
    setLignes((v) => [...(v ?? []), { libelle: libelleNeuf, libelleAgenda: null, regle: true, periode: false, comportement: 'rien', intervenant: false, systeme: false }]);
    setNouvelle('');
    setEtat('change');
  };

  const retirer = async (i: number) => {
    const x = lignes?.[i];
    if (!x || !(await confirm({ title: t('retirer'), message: x.libelle, confirmText: t('retirer'), variant: 'destructive' }))) return;
    setLignes((v) => v?.filter((_, j) => j !== i) ?? v);
    setEtat('change');
  };

  const enregistrer = async () => {
    if (!lignes) return;
    setEtat('en_cours');
    setRefus(null);
    const r = await apiFetch('/api/sis/natures', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ natures: lignes }),
    }).catch(() => null);
    if (!r?.ok) {
      const corps = (await r?.json().catch(() => ({}))) as { error?: string; libelle?: string } | undefined;
      setRefus(corps?.error ? t(`refus_${corps.error}`, { libelle: corps.libelle ?? '' }) : null);
      return setEtat('echec');
    }
    setLignes(((await r.json()) as { natures: Ligne[] }).natures);
    oublierLesNaturesLues();
    setEtat('fait');
  };

  const champ = 'rounded-md border border-border bg-background px-2 py-1 text-sm';
  if (!lignes) {
    return (
      <SettingsSection title={t('title')}>
        {etat === 'echec' ? <p className="text-sm text-destructive">{t('echec')}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={t('title')} description={t('description')}>
      <ConfirmDialog {...dialogProps} />
      <ul className="divide-y divide-border">
        {lignes.map((x, i) => (
          <li key={x.id ?? `neuve-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
            <span className="flex w-full items-center gap-1.5 sm:w-auto">
              <input value={x.libelle} maxLength={40} onChange={(e) => changer(i, { libelle: e.target.value })} aria-label={t('libelle')} className={cn(champ, 'min-w-0 flex-1 sm:w-44 sm:flex-none')} />
              {x.systeme && <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t('systeme')} />}
            </span>
            {x.libelleAgenda !== null && (
              <input
                value={x.libelleAgenda}
                maxLength={40}
                onChange={(e) => changer(i, { libelleAgenda: e.target.value })}
                aria-label={t('libelle_agenda')}
                title={t('libelle_agenda')}
                className={cn(champ, 'w-full sm:w-40')}
              />
            )}
            <label className="inline-flex items-center gap-1.5 text-sm" title={t('regle_aide')}>
              <input type="checkbox" checked={x.regle} disabled={x.systeme} onChange={(e) => changer(i, { regle: e.target.checked })} />
              {t('regle')}
            </label>
            <label className="inline-flex items-center gap-1.5 text-sm" title={t('periode_aide')}>
              <input type="checkbox" checked={x.periode} disabled={x.systeme} onChange={(e) => changer(i, { periode: e.target.checked })} />
              {t('periode')}
            </label>
            {x.periode && (
              <select value={x.comportement} disabled={x.systeme} onChange={(e) => changer(i, { comportement: e.target.value as ComportementDePeriode })} aria-label={t('comportement')} title={t('comportement')} className={champ}>
                {COMPORTEMENTS.map((c) => (
                  <option key={c} value={c}>
                    {t(`comportement_${c}`)}
                  </option>
                ))}
              </select>
            )}
            {x.regle && (
              <label className="inline-flex items-center gap-1.5 text-sm" title={t('intervenant_aide')}>
                <input type="checkbox" checked={x.intervenant} disabled={x.systeme} onChange={(e) => changer(i, { intervenant: e.target.checked })} />
                {t('intervenant')}
              </label>
            )}
            <button
              type="button"
              disabled={(!!x.id && !estAjoutee(x.id)) || x.utilisee}
              onClick={() => void retirer(i)}
              title={x.id && !estAjoutee(x.id) ? t('d_origine') : x.utilisee ? t('retirer_impossible') : t('retirer')}
              aria-label={t('retirer')}
              className="ms-auto rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-30"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={nouvelle}
          onChange={(e) => setNouvelle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), ajouter())}
          placeholder={t('nouvelle')}
          aria-label={t('nouvelle')}
          maxLength={40}
          className={cn(champ, 'w-48', libelleNeuf && pris && 'border-destructive')}
        />
        <button type="button" onClick={ajouter} disabled={!libelleNeuf || pris} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40">
          <Plus className="h-4 w-4" />
          {t('ajouter')}
        </button>
        <button
          type="button"
          onClick={() => void enregistrer()}
          disabled={etat !== 'change'}
          className="ms-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-40"
        >
          {etat === 'en_cours' && <Loader2 className="h-4 w-4 animate-spin" />}
          {t(etat === 'fait' ? 'enregistre' : 'enregistrer')}
        </button>
      </div>
      {etat === 'echec' && <p role="alert" className="mt-2 text-sm text-destructive">{refus ?? t('echec')}</p>}
    </SettingsSection>
  );
}
