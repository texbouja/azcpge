'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';
import { DisqueCategorie } from '@/components/lms/lms-categorie';
import { KEYWORD_PALETTE } from '@/stores/settings-store';
import { COULEURS_DE_NATURE } from '@/lib/lms/natures-couleurs';
import { cn } from '@/lib/utils';

/**
 * **Paramètres › Natures** (0.20.3) — les natures des activités des
 * professeurs, à superstaff et sisadmin@ : leur nom, l'abrégé et la couleur
 * de leur pastille — celle de toute publication de leurs activités. Une
 * nature qu'une activité porte ne se retire pas.
 */
interface Nature {
  id?: string;
  nom: string;
  abrege: string | null;
  couleur: string | null;
  utilisee?: boolean;
}

export function NaturesSettings() {
  const t = useTranslations('settings.natures');
  const [natures, setNatures] = useState<Nature[] | null>(null);
  const [nouvelle, setNouvelle] = useState('');
  const [etat, setEtat] = useState<'repos' | 'change' | 'en_cours' | 'fait' | 'echec'>('repos');
  const [refus, setRefus] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch('/api/lms/natures', { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setNatures(((await r.json()) as { natures: Nature[] }).natures) : setEtat('echec')))
      .catch(() => setEtat('echec'));
  }, []);

  const changer = (i: number, patch: Partial<Nature>) => {
    setNatures((v) => v?.map((x, j) => (j === i ? { ...x, ...patch } : x)) ?? v);
    setEtat('change');
  };

  const nomNeuf = nouvelle.trim();
  const pris = !!natures?.some((x) => x.nom.toLocaleLowerCase('fr') === nomNeuf.toLocaleLowerCase('fr'));
  const ajouter = () => {
    if (!nomNeuf || pris) return;
    setNatures((v) => [...(v ?? []), { nom: nomNeuf, abrege: nomNeuf.slice(0, 2), couleur: 'gray' }]);
    setNouvelle('');
    setEtat('change');
  };

  const enregistrer = async () => {
    if (!natures) return;
    setEtat('en_cours');
    setRefus(null);
    const r = await apiFetch('/api/lms/natures', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ natures }),
    }).catch(() => null);
    if (!r?.ok) {
      const corps = (await r?.json().catch(() => ({}))) as { error?: string; nom?: string } | undefined;
      setRefus(corps?.error ? t(`refus_${corps.error}`, { nom: corps.nom ?? '' }) : null);
      return setEtat('echec');
    }
    setNatures(((await r.json()) as { natures: Nature[] }).natures);
    setEtat('fait');
  };

  const champ = 'rounded-md border border-border bg-background px-2 py-1 text-sm';
  if (!natures) {
    return (
      <SettingsSection title={t('title')}>
        {etat === 'echec' ? <p className="text-sm text-destructive">{t('echec')}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={t('title')} description={t('description')}>
      <ul className="divide-y divide-border">
        {natures.map((x, i) => (
          <li key={x.id ?? `neuve-${i}`} className="flex flex-wrap items-center gap-2 py-2">
            <DisqueCategorie categorie={{ id: x.id ?? '', nom: x.nom, abrege: x.abrege, couleur: x.couleur }} petit />
            <input value={x.nom} maxLength={40} onChange={(e) => changer(i, { nom: e.target.value })} aria-label={t('nom')} className={cn(champ, 'w-48')} />
            <input value={x.abrege ?? ''} maxLength={3} onChange={(e) => changer(i, { abrege: e.target.value })} aria-label={t('abrege')} title={t('abrege')} className={cn(champ, 'w-14 text-center')} />
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t('couleur')}>
              {COULEURS_DE_NATURE.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={x.couleur === c}
                  aria-label={c}
                  onClick={() => changer(i, { couleur: c })}
                  className={cn('h-4 w-4 rounded-full', KEYWORD_PALETTE[c]?.dot, x.couleur === c && 'ring-2 ring-primary ring-offset-2 ring-offset-background')}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={x.utilisee}
              onClick={() => (setNatures((v) => v?.filter((_, j) => j !== i) ?? v), setEtat('change'))}
              title={x.utilisee ? t('retirer_impossible') : t('retirer')}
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
          className={cn(champ, 'w-48', nomNeuf && pris && 'border-destructive')}
        />
        <button type="button" onClick={ajouter} disabled={!nomNeuf || pris} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40">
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
