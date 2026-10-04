'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { SettingItem, SettingsSection } from '@/components/settings/settings-section';
import { THEMES, type EcranSis } from '@/components/sis/nomenclature';
import { ACCUEIL, accueilDe } from '@/lib/accueil';
import { usePolicyStore } from '@/stores/policy-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useSisStore } from '@/stores/sis-store';

/**
 * **La page d'accueil** (Sadik, 4 oct.) — l'écran où l'on entre : après la
 * connexion, au lancement de l'application installée, en tapant l'adresse du
 * site. Un module, puis l'un de ses écrans ; ceux du SIS sont ceux de la
 * barre, ouverts à la personne. Rien de choisi : la porte du socle, *Ma
 * fiche*.
 */
interface Choix {
  href: string;
  libelle: string;
}

export function PageDAccueilSettings() {
  const t = useTranslations('settings.accueil');
  const ts = useTranslations('sis');
  const choisi = accueilDe(useSettingsStore((s) => s.pageDAccueil));
  const updateSetting = useSettingsStore((s) => s.updateSetting);
  const session = useSisStore((s) => s.session);
  const actif = usePolicyStore((s) => s.isFeatureEnabled);

  const modules = useMemo(() => {
    const ouvert = (e: EcranSis) => {
      const actions = session?.ecrans[e.droit ?? e.id];
      return !!actions && (e.action ? !!actions[e.action] : Object.keys(actions).length > 0);
    };
    const ecransSis: Choix[] = [];
    for (const e of THEMES.flatMap((th) => th.ecrans)) {
      if (ouvert(e) && !ecransSis.some((c) => c.href === e.href)) {
        ecransSis.push({ href: e.href, libelle: e.libelle ?? ts(e.intitule ?? `ecran_${e.id}`) });
      }
    }
    const liste: Array<{ id: string; ecrans: Choix[] }> = [];
    if (actif('sisEnabled') && ecransSis.length) liste.push({ id: 'sis', ecrans: ecransSis });
    if (actif('lmsEnabled') && session?.ecrans.lms) {
      liste.push({ id: 'lms', ecrans: [{ href: '/lms', libelle: t('lms_cours') }, { href: '/lms/colles', libelle: t('lms_colles') }] });
    }
    liste.push({ id: 'mail', ecrans: [{ href: '/', libelle: t('mail') }] });
    if (actif('calendarEnabled')) liste.push({ id: 'calendar', ecrans: [{ href: '/calendar', libelle: t('calendar') }] });
    if (actif('contactsEnabled')) liste.push({ id: 'contacts', ecrans: [{ href: '/contacts', libelle: t('contacts') }] });
    if (actif('filesEnabled')) liste.push({ id: 'files', ecrans: [{ href: '/files', libelle: t('files') }] });
    return liste;
  }, [session, actif, t, ts]);

  const moduleDe = (href: string) => modules.find((m) => m.ecrans.some((e) => e.href === href));
  const courant = moduleDe(choisi) ?? moduleDe(ACCUEIL) ?? modules[0];
  const poser = (href: string) => updateSetting('pageDAccueil', href === ACCUEIL ? null : href);
  const champ = 'rounded-md border border-border bg-background px-2 py-1.5 text-sm';

  if (!courant) return null;
  return (
    <SettingsSection title={t('title')}>
      <SettingItem label={t('label')}>
        <div className="flex flex-wrap gap-2">
          <select value={courant.id} onChange={(e) => poser(modules.find((m) => m.id === e.target.value)?.ecrans[0]?.href ?? ACCUEIL)} aria-label={t('module')} className={champ}>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {t(m.id)}
              </option>
            ))}
          </select>
          {courant.ecrans.length > 1 && (
            <select value={courant.ecrans.some((e) => e.href === choisi) ? choisi : courant.ecrans[0].href} onChange={(e) => poser(e.target.value)} aria-label={t('ecran')} className={champ}>
              {courant.ecrans.map((e) => (
                <option key={e.href} value={e.href}>
                  {e.libelle}
                </option>
              ))}
            </select>
          )}
        </div>
      </SettingItem>
    </SettingsSection>
  );
}
