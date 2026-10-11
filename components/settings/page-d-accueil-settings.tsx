'use client';

import { useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { SettingItem, SettingsSection } from '@/components/settings/settings-section';
import { THEMES, type EcranSis } from '@/components/sis/nomenclature';
import { ECRANS_D_ACCUEIL, accueilDe, ecranParDefaut, type EcranDAccueil } from '@/lib/accueil';
import { usePolicyStore } from '@/stores/policy-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useSisStore } from '@/stores/sis-store';

/**
 * **La page d'accueil** (Sadik, 4 oct. ; liste et défauts, 0.12.1) —
 * l'écran où l'on entre : après la connexion, au lancement de l'application
 * installée, en tapant l'adresse du site. Cinq écrans, ceux que la personne
 * peut ouvrir ; *Élèves* pour l'administration. Rien de choisi : l'écran de
 * son rôle, qui suit le rôle s'il change.
 */
const ORDRE: EcranDAccueil[] = ['ma_semaine', 'taches', 'annonces', 'publications', 'classes', 'fiche', 'eleves'];

interface Choix {
  id: EcranDAccueil;
  href: string;
  libelle: string;
}

export function PageDAccueilSettings() {
  const t = useTranslations('settings.accueil');
  const ts = useTranslations('sis');
  const pageDAccueil = useSettingsStore((s) => s.pageDAccueil);
  const updateSetting = useSettingsStore((s) => s.updateSetting);
  const session = useSisStore((s) => s.session);
  const charger = useSisStore((s) => s.charger);
  const actif = usePolicyStore((s) => s.isFeatureEnabled);

  useEffect(() => {
    void charger();
  }, [charger]);

  const parDefaut = session ? ecranParDefaut(session.roles) : null;

  const choix = useMemo(() => {
    if (!session) return [];
    const ecranSis = (href: string) => THEMES.flatMap((th) => th.ecrans).find((e) => e.href === href);
    const ouvert = (e: EcranSis) => {
      const actions = session.ecrans[e.droit ?? e.id];
      return !!actions && (e.action ? !!actions[e.action] : Object.keys(actions).length > 0);
    };
    return ORDRE.flatMap((id): Choix[] => {
      const href = ECRANS_D_ACCUEIL[id];
      if (id === 'eleves' && parDefaut !== 'eleves') return [];
      if (id === 'publications') return actif('lmsEnabled') && session.ecrans.lms?.consulter ? [{ id, href, libelle: t('publications') }] : [];
      if (id === 'annonces') return actif('lmsEnabled') && session.ecrans.lms ? [{ id, href, libelle: t('annonces') }] : [];
      const e = ecranSis(href);
      return e && actif('sisEnabled') && ouvert(e) ? [{ id, href, libelle: e.libelle ?? ts(e.intitule ?? `ecran_${e.id}`) }] : [];
    });
  }, [session, parDefaut, actif, t, ts]);

  if (!parDefaut || !choix.length) return null;
  const hrefParDefaut = ECRANS_D_ACCUEIL[parDefaut];
  const choisi = accueilDe(pageDAccueil);
  const valeur = choix.some((c) => c.href === choisi) ? choisi : hrefParDefaut;

  return (
    <SettingsSection title={t('title')}>
      <SettingItem label={t('label')}>
        <select
          value={valeur}
          // L'écran du rôle ne se retient pas : il suit le rôle.
          onChange={(e) => updateSetting('pageDAccueil', e.target.value === hrefParDefaut ? null : e.target.value)}
          aria-label={t('label')}
          className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
        >
          {choix.map((c) => (
            <option key={c.id} value={c.href}>
              {c.libelle}
            </option>
          ))}
        </select>
      </SettingItem>
    </SettingsSection>
  );
}
