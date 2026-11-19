'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';
import { cn } from '@/lib/utils';

/**
 * **Paramètres › LMS › *Colles*** (chantier 0.22.2, lot 3) — la voie de
 * publication des rapports du colleur, et s'il y joint ses énoncés (11 nov.
 * 2026). Un choix s'enregistre d'un geste.
 */
type Voie = 'intention' | 'fin_de_semaine';
const VOIES: Voie[] = ['fin_de_semaine', 'intention'];

export function LmsCollesSettings() {
  const t = useTranslations('settings.lms');
  const [voie, setVoie] = useState<Voie | null>(null);
  const [enonces, setEnonces] = useState(true);
  const [erreur, setErreur] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch('/api/lms/colles/voie', { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      const lu = (await r.json()) as { voie: Voie; enonces?: boolean };
      setVoie(lu.voie);
      setEnonces(lu.enonces !== false);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const ecrire = async (corps: { voie?: Voie; enonces?: boolean }) => {
    if (envoi) return;
    setEnvoi(true);
    setErreur(false);
    try {
      const r = await apiFetch('/api/lms/colles/voie', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps)
      });
      if (!r.ok) return setErreur(true);
      const lu = (await r.json()) as { voie: Voie; enonces?: boolean };
      setVoie(lu.voie);
      setEnonces(lu.enonces !== false);
    } catch {
      setErreur(true);
    } finally {
      setEnvoi(false);
    }
  };
  const choisir = (v: Voie) => (v === voie ? undefined : ecrire({ voie: v }));

  if (!voie && !erreur) return <Loader2 className="w-5 h-5 animate-spin mx-auto my-12 text-muted-foreground" />;

  return (
    <SettingsSection title={t('voie_title')}>
      <div role="radiogroup" aria-label={t('voie_title')} className="space-y-2 max-w-md">
        {VOIES.map((v) => (
          <label
            key={v}
            title={t(`voie_${v}_aide`)}
            className={cn('flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm', voie === v ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted')}
          >
            <input type="radio" name="voie" checked={voie === v} disabled={envoi} onChange={() => void choisir(v)} />
            {t(`voie_${v}`)}
          </label>
        ))}
      </div>
      <label title={t('voie_enonces_aide')} className="flex max-w-md cursor-pointer items-center gap-3 px-3 py-2 text-sm">
        <input type="checkbox" checked={enonces} disabled={envoi} onChange={(e) => void ecrire({ enonces: e.target.checked })} />
        {t('voie_enonces')}
      </label>
      {erreur && <p className="text-sm text-destructive">{t('indisponible')}</p>}
    </SettingsSection>
  );
}
