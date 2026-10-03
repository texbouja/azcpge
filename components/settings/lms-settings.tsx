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
 * publication des rapports du colleur. Un choix s'enregistre d'un geste.
 */
type Voie = 'intention' | 'fin_de_semaine';
const VOIES: Voie[] = ['fin_de_semaine', 'intention'];

export function LmsCollesSettings() {
  const t = useTranslations('settings.lms');
  const [voie, setVoie] = useState<Voie | null>(null);
  const [erreur, setErreur] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch('/api/lms/colles/voie', { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setVoie(((await r.json()) as { voie: Voie }).voie);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const choisir = async (v: Voie) => {
    if (v === voie || envoi) return;
    setEnvoi(true);
    setErreur(false);
    try {
      const r = await apiFetch('/api/lms/colles/voie', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ voie: v })
      });
      if (!r.ok) return setErreur(true);
      setVoie(((await r.json()) as { voie: Voie }).voie);
    } catch {
      setErreur(true);
    } finally {
      setEnvoi(false);
    }
  };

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
      {erreur && <p className="text-sm text-destructive">{t('indisponible')}</p>}
    </SettingsSection>
  );
}
