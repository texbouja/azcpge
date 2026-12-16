'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';
import { NOM_COURT_MAX, NOM_MAX } from '@/lib/sis/matieres';
import { cn } from '@/lib/utils';

/**
 * **Paramètres › Matières** (chantier 0.02.11) — à la direction et à
 * sisadmin@. Une matière s'ajoute ou se renomme ; elle ne se retire pas.
 * Un nom changé se lit partout d'un coup : tout la désigne par son
 * identifiant.
 */
interface Ligne {
  id: string;
  nom: string;
  nomCourt: string;
}

type Etat = 'repos' | 'en_cours' | 'fait' | 'echec';

export function MatieresSettings() {
  const t = useTranslations('settings.matieres');
  const [lues, setLues] = useState<Ligne[] | null>(null);
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [neuve, setNeuve] = useState({ nom: '', nomCourt: '' });
  const [etat, setEtat] = useState<Etat>('repos');
  const [refus, setRefus] = useState<string | null>(null);
  const [chargement, setChargement] = useState<'en_cours' | 'echec'>('en_cours');

  const recevoir = (m: Ligne[]) => {
    setLues(m);
    setLignes(m);
  };

  useEffect(() => {
    void apiFetch('/api/sis/matieres', { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? recevoir(((await r.json()) as { matieres: Ligne[] }).matieres) : setChargement('echec')))
      .catch(() => setChargement('echec'));
  }, []);

  const changees = lignes.filter((x) => {
    const avant = lues?.find((l) => l.id === x.id);
    return avant && (avant.nom !== x.nom.trim() || avant.nomCourt !== x.nomCourt.trim());
  });

  const changer = (id: string, patch: Partial<Ligne>) => {
    setLignes((v) => v.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    setEtat('repos');
    setRefus(null);
  };

  const envoyer = async (method: 'POST' | 'PUT', corps: object): Promise<Ligne | null> => {
    const r = await apiFetch('/api/sis/matieres', {
      method,
      headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
      body: JSON.stringify(corps),
    }).catch(() => null);
    if (r?.ok) return ((await r.json()) as { matiere: Ligne }).matiere;
    const code = ((await r?.json().catch(() => ({}))) as { error?: string } | undefined)?.error;
    setRefus(code && t.has(`refus_${code}`) ? t(`refus_${code}`) : t('echec'));
    setEtat('echec');
    return null;
  };

  const enregistrer = async () => {
    if (!lues) return;
    setEtat('en_cours');
    setRefus(null);
    let suite = lues;
    for (const x of changees) {
      const m = await envoyer('PUT', x);
      if (!m) return;
      suite = suite.map((l) => (l.id === m.id ? m : l));
      setLues(suite);
    }
    recevoir(suite);
    setEtat('fait');
  };

  const ajouter = async () => {
    if (!lues || !neuve.nom.trim() || !neuve.nomCourt.trim()) return;
    setEtat('en_cours');
    setRefus(null);
    const m = await envoyer('POST', neuve);
    if (!m) return;
    setLues([...lues, m]);
    setLignes((v) => [...v, m]);
    setNeuve({ nom: '', nomCourt: '' });
    setEtat('fait');
  };

  const champ = 'min-w-0 rounded-md border border-border bg-background px-2 py-1 text-sm';
  if (!lues) {
    return (
      <SettingsSection title={t('title')}>
        {chargement === 'echec' ? <p className="text-sm text-destructive">{t('echec')}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={t('title')}>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-x-2 gap-y-1.5 sm:max-w-lg">
        <span className="text-xs text-muted-foreground">{t('nom')}</span>
        <span className="text-xs text-muted-foreground" title={t('nom_court_aide')}>{t('nom_court')}</span>
        {lignes.map((x) => (
          <div key={x.id} className="contents">
            <input value={x.nom} maxLength={NOM_MAX} onChange={(e) => changer(x.id, { nom: e.target.value })} aria-label={t('nom')} className={champ} />
            <input value={x.nomCourt} maxLength={NOM_COURT_MAX} onChange={(e) => changer(x.id, { nomCourt: e.target.value })} aria-label={t('nom_court')} title={t('nom_court_aide')} className={champ} />
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-end sm:max-w-lg">
        <button
          type="button"
          onClick={() => void enregistrer()}
          disabled={changees.length === 0 || etat === 'en_cours'}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-40"
        >
          {etat === 'en_cours' && changees.length > 0 && <Loader2 className="h-4 w-4 animate-spin" />}
          {t(etat === 'fait' && changees.length === 0 ? 'enregistre' : 'enregistrer')}
        </button>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_7rem] gap-2 border-t border-border pt-4 sm:max-w-lg">
        <input value={neuve.nom} maxLength={NOM_MAX} onChange={(e) => setNeuve({ ...neuve, nom: e.target.value })} placeholder={t('nouvelle')} aria-label={t('nouvelle')} className={champ} />
        <input
          value={neuve.nomCourt}
          maxLength={NOM_COURT_MAX}
          onChange={(e) => setNeuve({ ...neuve, nomCourt: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), void ajouter())}
          placeholder={t('nom_court')}
          aria-label={t('nom_court')}
          title={t('nom_court_aide')}
          className={champ}
        />
        <button
          type="button"
          onClick={() => void ajouter()}
          disabled={!neuve.nom.trim() || !neuve.nomCourt.trim() || etat === 'en_cours'}
          className={cn('col-span-2 inline-flex items-center justify-self-start gap-1 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40')}
        >
          <Plus className="h-4 w-4" />
          {t('ajouter')}
        </button>
      </div>
      {etat === 'echec' && <p role="alert" className="mt-2 text-sm text-destructive">{refus ?? t('echec')}</p>}
    </SettingsSection>
  );
}
