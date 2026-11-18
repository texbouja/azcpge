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

/**
 * **Paramètres › LMS › *Quiz*** (chantier 0.68.2) — le professeur ouvre ses
 * cours aux quiz, un à un : ouvert, le cours a sa rubrique dans la section
 * *Quiz* du LMS, pour lui et pour la classe. Refermé, la rubrique disparaît ;
 * les quiz écrits restent. Un geste s'enregistre.
 */
interface CoursAuxQuiz {
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
  ouvert: boolean;
}

export function LmsQuizSettings() {
  const t = useTranslations('settings.lms');
  const [cours, setCours] = useState<CoursAuxQuiz[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [envoi, setEnvoi] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch('/api/lms/quiz-cours', { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setCours(((await r.json()) as { cours: CoursAuxQuiz[] }).cours) : setErreur(true)))
      .catch(() => setErreur(true));
  }, []);

  const basculer = async (c: CoursAuxQuiz) => {
    const cle = `${c.classeId}|${c.matiereId}`;
    if (envoi) return;
    setEnvoi(cle);
    setErreur(false);
    try {
      const r = await apiFetch('/api/lms/quiz-cours', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ classeId: c.classeId, matiereId: c.matiereId, ouvert: !c.ouvert })
      });
      if (!r.ok) return setErreur(true);
      setCours(((await r.json()) as { cours: CoursAuxQuiz[] }).cours);
    } catch {
      setErreur(true);
    } finally {
      setEnvoi(null);
    }
  };

  if (!cours && !erreur) return <Loader2 className="w-5 h-5 animate-spin mx-auto my-12 text-muted-foreground" />;

  return (
    <SettingsSection title={t('quiz_title')}>
      {cours && cours.length === 0 && <p className="text-sm text-muted-foreground">{t('quiz_aucun_cours')}</p>}
      <div className="space-y-1 max-w-md">
        {(cours ?? []).map((c) => (
          <label key={`${c.classeId}|${c.matiereId}`} title={t('quiz_cours_aide')} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted">
            <input type="checkbox" checked={c.ouvert} disabled={!!envoi} onChange={() => void basculer(c)} />
            {c.classe} · {c.matiere}
            {envoi === `${c.classeId}|${c.matiereId}` && <Loader2 className="ms-auto h-3.5 w-3.5 animate-spin text-muted-foreground" />}
          </label>
        ))}
      </div>
      {erreur && <p role="alert" className="mt-2 text-sm text-destructive">{t('quiz_erreur')}</p>}
    </SettingsSection>
  );
}
