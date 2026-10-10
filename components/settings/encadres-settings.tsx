'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';
import { COULEURS, NOM_DE_TYPE, NUMEROTATIONS, type TypeDEncadre } from '@/lib/lms/encadres';
import { cn } from '@/lib/utils';

/**
 * **Paramètres › Encadrés** (0.32.2) — les types d'encadré du centre, à
 * l'administration seule : libellé, couleur, numérotation, plié par défaut.
 * Les intégrés se règlent ; les types du centre s'ajoutent et se retirent.
 * Une règle du centre : elle vaut pour tous les éditeurs.
 */
export function EncadresSettings() {
  const t = useTranslations('settings.encadres');
  const [types, setTypes] = useState<TypeDEncadre[] | null>(null);
  const [nouveau, setNouveau] = useState('');
  const [etat, setEtat] = useState<'repos' | 'change' | 'en_cours' | 'fait' | 'echec'>('repos');

  useEffect(() => {
    void apiFetch('/api/lms/encadres', { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setTypes(((await r.json()) as { types: TypeDEncadre[] }).types) : setEtat('echec')))
      .catch(() => setEtat('echec'));
  }, []);

  const changer = (nom: string, patch: Partial<TypeDEncadre>) => {
    setTypes((v) => v?.map((x) => (x.nom === nom ? { ...x, ...patch } : x)) ?? v);
    setEtat('change');
  };

  const nomNeuf = nouveau.trim().toLowerCase();
  const nomPris = !!types?.some((x) => x.nom === nomNeuf);
  const ajouter = () => {
    if (!NOM_DE_TYPE.test(nomNeuf) || nomPris) return;
    setTypes((v) => [...(v ?? []), { nom: nomNeuf, libelle: nomNeuf.charAt(0).toUpperCase() + nomNeuf.slice(1), numerotation: 'aucune', couleur: 'info', plie: false, integre: false }]);
    setNouveau('');
    setEtat('change');
  };

  const enregistrer = async () => {
    if (!types) return;
    setEtat('en_cours');
    const r = await apiFetch('/api/lms/encadres', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ types }),
    }).catch(() => null);
    if (!r?.ok) return setEtat('echec');
    setTypes(((await r.json()) as { types: TypeDEncadre[] }).types);
    setEtat('fait');
  };

  const champ = 'rounded-md border border-border bg-background px-2 py-1 text-sm';
  if (!types) {
    return (
      <SettingsSection title={t('title')}>
        {etat === 'echec' ? <p className="text-sm text-destructive">{t('echec')}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={t('title')} description={t('description')}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 pr-2 font-medium">{t('nom')}</th>
              <th className="py-1 pr-2 font-medium">{t('libelle')}</th>
              <th className="py-1 pr-2 font-medium">{t('numerotation')}</th>
              <th className="py-1 pr-2 font-medium">{t('couleur')}</th>
              <th className="py-1 pr-2 font-medium" title={t('plie_titre')}>{t('plie')}</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {types.map((x) => (
              <tr key={x.nom}>
                <td className="py-1.5 pr-2 font-mono text-xs">{x.nom}</td>
                <td className="py-1.5 pr-2">
                  <input value={x.libelle} maxLength={40} onChange={(e) => changer(x.nom, { libelle: e.target.value })} aria-label={t('libelle')} className={cn(champ, 'w-36')} />
                </td>
                <td className="py-1.5 pr-2">
                  <select value={x.numerotation} onChange={(e) => changer(x.nom, { numerotation: e.target.value as TypeDEncadre['numerotation'] })} aria-label={t('numerotation')} className={champ}>
                    {NUMEROTATIONS.map((n) => (
                      <option key={n} value={n}>
                        {t(`numerotation_${n}`)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-1.5 pr-2">
                  <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t('couleur')}>
                    {COULEURS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        role="radio"
                        aria-checked={x.couleur === c.id}
                        title={t(`couleur_${c.id}`)}
                        aria-label={t(`couleur_${c.id}`)}
                        onClick={() => changer(x.nom, { couleur: c.id })}
                        className={cn('h-5 w-5 rounded-full border-2', x.couleur === c.id ? 'border-foreground' : 'border-transparent')}
                        style={{ background: c.clair, borderStyle: c.id === 'proof' ? 'dashed' : undefined }}
                      />
                    ))}
                  </div>
                </td>
                <td className="py-1.5 pr-2">
                  <input type="checkbox" checked={x.plie} onChange={(e) => changer(x.nom, { plie: e.target.checked })} aria-label={t('plie')} className="h-4 w-4" />
                </td>
                <td className="py-1.5 text-right">
                  {!x.integre && (
                    <button
                      type="button"
                      onClick={() => (setTypes((v) => v?.filter((y) => y.nom !== x.nom) ?? v), setEtat('change'))}
                      title={t('retirer')}
                      aria-label={t('retirer')}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={nouveau}
          onChange={(e) => setNouveau(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), ajouter())}
          placeholder={t('nouveau')}
          aria-label={t('nouveau')}
          title={t('nouveau_titre')}
          className={cn(champ, 'w-44 font-mono', nomNeuf && (!NOM_DE_TYPE.test(nomNeuf) || nomPris) && 'border-destructive')}
        />
        <button type="button" onClick={ajouter} disabled={!NOM_DE_TYPE.test(nomNeuf) || nomPris} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40">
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
      {etat === 'echec' && <p role="alert" className="mt-2 text-sm text-destructive">{t('echec')}</p>}
    </SettingsSection>
  );
}
