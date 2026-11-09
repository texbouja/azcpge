'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';
import { COMMANDES_MAX, enMacros, essayer, poserLePreambule, PREAMBULE_PAR_DEFAUT, refusDuPreambule, type Commande } from '@/lib/lms/preambule';
import { cn } from '@/lib/utils';
import 'katex/dist/katex.min.css';

/**
 * **Paramètres › Préambule** (0.32.11) — les commandes KaTeX du centre, à
 * l'administration seule : un nom, sa définition, son rendu. Elles valent
 * dans toute formule de la plateforme, à l'écran comme au papier.
 */
export function PreambuleSettings() {
  const t = useTranslations('settings.preambule');
  const [commandes, setCommandes] = useState<Commande[] | null>(null);
  const [etat, setEtat] = useState<'repos' | 'change' | 'en_cours' | 'fait' | 'echec'>('repos');
  const [refusServeur, setRefusServeur] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch('/api/lms/preambule', { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setCommandes(((await r.json()) as { commandes: Commande[] }).commandes) : setEtat('echec')))
      .catch(() => setEtat('echec'));
  }, []);

  const propres = useMemo(() => commandes?.map((c) => ({ nom: c.nom.trim(), corps: c.corps.trim() })) ?? [], [commandes]);
  const refus = useMemo(() => (commandes ? refusDuPreambule(propres) : null), [commandes, propres]);
  // Chaque ligne, essayée : son rendu (arguments en lettres, `\abs{a}`), ou l'erreur de KaTeX, à sa place.
  const rendus = useMemo(() => {
    const macros = enMacros(propres);
    return propres.map((c) => (!/^\\[A-Za-z]+$/.test(c.nom) || !c.corps ? null : essayer(c, macros, 'abcdefghi')));
  }, [propres]);

  const changer = (k: number, patch: Partial<Commande>) => {
    setCommandes((v) => v?.map((x, i) => (i === k ? { ...x, ...patch } : x)) ?? v);
    setEtat('change');
    setRefusServeur(null);
  };
  const remplacer = (v: Commande[]) => {
    setCommandes(v);
    setEtat('change');
    setRefusServeur(null);
  };

  const enregistrer = async () => {
    if (refus) return;
    setEtat('en_cours');
    const r = await apiFetch('/api/lms/preambule', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ commandes: propres }),
    }).catch(() => null);
    if (!r) return setEtat('echec');
    const corps = (await r.json().catch(() => ({}))) as { commandes?: Commande[]; detail?: string };
    if (!r.ok || !corps.commandes) {
      setRefusServeur(corps.detail ?? null);
      return setEtat(corps.detail ? 'change' : 'echec');
    }
    setCommandes(corps.commandes);
    poserLePreambule(corps.commandes);
    setEtat('fait');
  };

  const champ = 'rounded-md border border-border bg-background px-2 py-1 font-mono text-sm';
  if (!commandes) {
    return (
      <SettingsSection title={t('title')}>
        {etat === 'echec' ? <p className="text-sm text-destructive">{t('echec')}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  const motif = refus ?? refusServeur;
  return (
    <SettingsSection title={t('title')} description={t('description')}>
      <ul className="divide-y divide-border">
        {commandes.map((c, k) => (
          <li key={k} className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-2 lg:grid-cols-[7rem_minmax(0,1fr)_9rem_auto]">
            <input value={c.nom} maxLength={40} spellCheck={false} onChange={(e) => changer(k, { nom: e.target.value })} placeholder="\R" aria-label={t('nom')} className={cn(champ, 'w-full')} />
            <input
              value={c.corps}
              maxLength={400}
              spellCheck={false}
              onChange={(e) => changer(k, { corps: e.target.value })}
              placeholder="\mathbb{R}"
              aria-label={t('corps')}
              title={t('corps_titre')}
              className={cn(champ, 'w-full')}
            />
            {/* Le rendu : sous la définition au téléphone, dans sa colonne au large. */}
            <span className="col-start-2 col-span-2 row-start-2 min-w-0 overflow-x-auto text-sm lg:col-start-3 lg:col-span-1 lg:row-start-1 lg:text-center" aria-label={t('rendu')}>
              {rendus[k] && 'erreur' in rendus[k] ? (
                <span className="font-mono text-xs text-destructive">{rendus[k].erreur}</span>
              ) : (
                <span dangerouslySetInnerHTML={{ __html: rendus[k]?.html ?? '' }} />
              )}
            </span>
            <button
              type="button"
              onClick={() => remplacer(commandes.filter((_, i) => i !== k))}
              title={t('retirer')}
              aria-label={t('retirer')}
              className="col-start-3 row-start-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive lg:col-start-4"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => remplacer([...commandes, { nom: '', corps: '' }])}
          disabled={commandes.length >= COMMANDES_MAX}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          {t('ajouter')}
        </button>
        <button type="button" onClick={() => remplacer([...PREAMBULE_PAR_DEFAUT])} className="rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted">
          {t('par_defaut')}
        </button>
        <button
          type="button"
          onClick={() => void enregistrer()}
          disabled={etat !== 'change' || !!refus}
          className="ms-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-40"
        >
          {etat === 'en_cours' && <Loader2 className="h-4 w-4 animate-spin" />}
          {t(etat === 'fait' ? 'enregistre' : 'enregistrer')}
        </button>
      </div>
      {motif && etat !== 'repos' && (
        <p role="alert" className="mt-2 font-mono text-sm text-destructive">
          {motif}
        </p>
      )}
      {etat === 'echec' && <p role="alert" className="mt-2 text-sm text-destructive">{t('echec')}</p>}
    </SettingsSection>
  );
}
