'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Mail, Plus, X } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';

/**
 * **Paramètres › Overleaf** (0.07.1) — à sisadmin@ : les élèves à qui
 * Overleaf est ouvert. Un élève le demande par courrier ; on l'ajoute ici,
 * par son nom ou son adresse, et on peut le lui retirer. Une tâche de la
 * machine crée son compte Overleaf, puis un courrier lui dit comment entrer
 * (12 oct.) ; il se renvoie d'un geste.
 */
interface Eleve {
  adresse: string;
  nom: string;
}

export function OverleafSettings() {
  const t = useTranslations('settings.overleaf');
  const [donnees, setDonnees] = useState<{ accordes: Array<Eleve & { accordeLe: string; aviseLe: string | null }>; eleves: Eleve[] } | null>(null);
  const [echec, setEchec] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [enCours, setEnCours] = useState(false);
  /** Le dernier courrier : à qui, et s'il est parti. */
  const [courrier, setCourrier] = useState<{ nom: string; etat: 'parti' | 'non_parti' | 'attente' } | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch('/api/identite/acces-overleaf', { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setEchec(true);
    setDonnees(await r.json());
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const accordes = useMemo(() => new Set(donnees?.accordes.map((a) => a.adresse)), [donnees]);
  const s = saisie.trim().toLowerCase();
  const choisi = donnees?.eleves.find((e) => !accordes.has(e.adresse) && (e.adresse === s || `${e.nom} — ${e.adresse}`.toLowerCase() === s));

  const changer = async (adresse: string, methode: 'POST' | 'DELETE', renvoyer = false) => {
    setEnCours(true);
    setCourrier(null);
    const r = await apiFetch('/api/identite/acces-overleaf', {
      method: methode,
      headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ adresse, renvoyer }),
    }).catch(() => null);
    const corps = r?.ok ? ((await r.json().catch(() => ({}))) as { avise?: boolean | null }) : {};
    const nom = donnees?.eleves.find((e) => e.adresse === adresse)?.nom ?? adresse;
    if (renvoyer) setCourrier({ nom, etat: corps.avise === true ? 'parti' : corps.avise === false ? 'non_parti' : 'attente' });
    setSaisie('');
    await charger();
    setEnCours(false);
  };

  if (!donnees) {
    return (
      <SettingsSection title={t('title')}>
        {echec ? <p className="text-sm text-destructive">{t('echec')}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={t('title')} description={t('description')}>
      {donnees.accordes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('aucun')}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {donnees.accordes.map((a) => (
            <li key={a.adresse} className="flex flex-wrap items-center gap-x-3 px-3 py-2 text-sm">
              <span className="font-medium">{a.nom}</span>
              <span className="text-xs text-muted-foreground">{a.adresse}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{a.accordeLe.slice(0, 10)}</span>
              {/* Le compte Overleaf se crée d'avance, puis le courrier part (0.07.1, lot 4). */}
              <span className="text-xs tabular-nums text-muted-foreground" title={t(a.aviseLe ? 'courrier_le_titre' : 'en_attente_titre')}>
                {a.aviseLe ? t('courrier_le', { date: a.aviseLe.slice(0, 10) }) : t('en_attente')}
              </span>
              <button
                type="button"
                disabled={enCours}
                onClick={() => void changer(a.adresse, 'POST', true)}
                title={t('renvoyer')}
                aria-label={t('renvoyer')}
                className="ms-auto rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <Mail className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={enCours}
                onClick={() => void changer(a.adresse, 'DELETE')}
                title={t('retirer')}
                aria-label={t('retirer')}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (choisi) void changer(choisi.adresse, 'POST');
        }}
      >
        <input
          list="overleaf-eleves"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          placeholder={t('ajouter_placeholder')}
          aria-label={t('ajouter_placeholder')}
          className="w-80 max-w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
        />
        <datalist id="overleaf-eleves">
          {donnees.eleves
            .filter((e) => !accordes.has(e.adresse))
            .map((e) => (
              <option key={e.adresse} value={`${e.nom} — ${e.adresse}`} />
            ))}
        </datalist>
        <button type="submit" disabled={!choisi || enCours} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40">
          {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {t('ajouter')}
        </button>
      </form>
      {courrier && (
        <p className={courrier.etat === 'non_parti' ? 'mt-2 text-xs text-destructive' : 'mt-2 text-xs text-muted-foreground'}>
          {t(courrier.etat === 'parti' ? 'courrier_parti' : courrier.etat === 'non_parti' ? 'courrier_non_parti' : 'courrier_attente', { nom: courrier.nom })}
        </p>
      )}
    </SettingsSection>
  );
}
