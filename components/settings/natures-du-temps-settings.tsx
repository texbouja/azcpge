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
 * **Paramètres › Types dans l'EDT, Natures dans l'Agenda** (chantier
 * 0.03.10) — deux modules sur une même table, à la direction et à
 * sisadmin@ (Sadik, 1er nov. : un seul module mêlait le TIPE et l'échéance
 * TIPE). Chacun ne montre que ce qu'il propose : un *Type* se nomme et
 * admet un intervenant ; une *Nature* se nomme — du nom que l'Agenda lui
 * donne — et dit ce que fait sa période.
 *
 * *Retirer* : une nature ajoutée que rien ne porte s'efface ; une autre
 * n'est plus proposée ici. Tapée de nouveau dans *Ajouter*, elle revient.
 */
type Ligne = Omit<NatureDuTemps, 'id' | 'rang'> & { id?: string; utilisee?: boolean };
type Plan = 'regle' | 'periode';

const COMPORTEMENTS: ComportementDePeriode[] = ['pose', 'remplace', 'interrompt', 'rien'];
const memeNom = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');

export function NaturesDuTempsSettings({ plan }: { plan: Plan }) {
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

  /** Le nom que ce module montre : dans l'Agenda, celui de l'Agenda s'il en a un. */
  const nomDe = (x: Ligne) => (plan === 'periode' && x.libelleAgenda !== null ? x.libelleAgenda : x.libelle);
  const nommer = (x: Ligne, nom: string): Partial<Ligne> => (plan === 'periode' && x.libelleAgenda !== null ? { libelleAgenda: nom } : { libelle: nom });

  const changer = (i: number, patch: Partial<Ligne>) => {
    setLignes((v) => v?.map((x, j) => (j === i ? { ...x, ...patch } : x)) ?? v);
    setEtat('change');
  };

  const nomNeuf = nouvelle.trim();
  const proposee = !!lignes?.some((x) => x[plan] && memeNom(nomDe(x), nomNeuf));
  const ajouter = () => {
    if (!nomNeuf || proposee || !lignes) return;
    // Une nature qu'on ne proposait plus revient, sous son nom ; sinon, une neuve.
    const i = lignes.findIndex((x) => !x.systeme && memeNom(nomDe(x), nomNeuf));
    if (i >= 0) changer(i, { [plan]: true });
    else {
      setLignes([...lignes, { libelle: nomNeuf, libelleAgenda: null, regle: plan === 'regle', periode: plan === 'periode', comportement: plan === 'periode' ? 'remplace' : 'rien', intervenant: false, systeme: false }]);
      setEtat('change');
    }
    setNouvelle('');
  };

  const retirer = async (i: number) => {
    const x = lignes?.[i];
    if (!x || !(await confirm({ title: t('retirer'), message: nomDe(x), confirmText: t('retirer'), variant: 'destructive' }))) return;
    const ailleurs = plan === 'regle' ? x.periode : x.regle;
    const sEfface = !ailleurs && (!x.id || estAjoutee(x.id)) && !x.utilisee;
    if (sEfface) {
      setLignes((v) => v?.filter((_, j) => j !== i) ?? v);
      setEtat('change');
    } else changer(i, { [plan]: false });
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

  const titre = t(plan === 'regle' ? 'types_title' : 'natures_title');
  const champ = 'rounded-md border border-border bg-background px-2 py-1 text-sm';
  if (!lignes) {
    return (
      <SettingsSection title={titre}>
        {etat === 'echec' ? <p className="text-sm text-destructive">{t('echec')}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={titre}>
      <ConfirmDialog {...dialogProps} />
      <ul className="divide-y divide-border">
        {lignes.map((x, i) =>
          !x[plan] ? null : (
            <li key={x.id ?? `neuve-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
              <span className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-xs">
                <input value={nomDe(x)} maxLength={40} onChange={(e) => changer(i, nommer(x, e.target.value))} aria-label={t('libelle')} className={cn(champ, 'min-w-0 flex-1')} />
                {x.systeme && <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t('systeme')} />}
              </span>
              {plan === 'periode' ? (
                <select value={x.comportement} disabled={x.systeme} onChange={(e) => changer(i, { comportement: e.target.value as ComportementDePeriode })} aria-label={t('comportement')} title={t('comportement')} className={champ}>
                  {COMPORTEMENTS.map((c) => (
                    <option key={c} value={c}>
                      {t(`comportement_${c}`)}
                    </option>
                  ))}
                </select>
              ) : (
                <label className="inline-flex items-center gap-1.5 text-sm" title={t('intervenant_aide')}>
                  <input type="checkbox" checked={x.intervenant} disabled={x.systeme} onChange={(e) => changer(i, { intervenant: e.target.checked })} />
                  {t('intervenant')}
                </label>
              )}
              <button
                type="button"
                disabled={x.systeme}
                onClick={() => void retirer(i)}
                title={x.systeme ? t('systeme') : t('retirer')}
                aria-label={t('retirer')}
                className="ms-auto rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          )
        )}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={nouvelle}
          onChange={(e) => setNouvelle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), ajouter())}
          placeholder={t(plan === 'regle' ? 'nouveau_type' : 'nouvelle_nature')}
          aria-label={t(plan === 'regle' ? 'nouveau_type' : 'nouvelle_nature')}
          maxLength={40}
          className={cn(champ, 'w-48', nomNeuf && proposee && 'border-destructive')}
        />
        <button type="button" onClick={ajouter} disabled={!nomNeuf || proposee} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40">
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
