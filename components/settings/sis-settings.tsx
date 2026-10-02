'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import { SettingsSection } from '@/components/settings/settings-section';
import { Baremes } from '@/components/sis/baremes';
import { GrilleColles } from '@/components/sis/grille-colles';

/**
 * **Les réglages du centre — ce que le règlement décide, et que le code ne
 * devine pas.**
 *
 * Le délai de justification vit ici plutôt que dans le code parce que c'est
 * une règle de *ce* centre : quarante-huit heures aujourd'hui, autre chose
 * l'an prochain ou ailleurs. Le fuseau vit ici pour la même raison, et pour
 * une autre en plus — c'est la seule façon qu'aucune fonction d'horloge ne se
 * rabatte en silence sur celui de la machine.
 *
 * **Lecture pour tous, écriture pour la direction.** Un professeur ou un
 * élève a besoin de connaître le délai ; en décider est autre chose.
 */
interface Configuration {
  fuseau: string;
  delaiJustificationHeures: number;
  scanPagesMax: number;
  peutEcrire?: boolean;
}

/** Réglages › SIS › *Le centre* : le fuseau, posé à l'ouverture. */
export function SisCentreSettings() {
  return <ReglagesDuCentre partie="centre" />;
}

/** Réglages › SIS › *Absences* : le délai de justification. */
export function SisAbsencesSettings() {
  return <ReglagesDuCentre partie="absences" />;
}

/**
 * Réglages › SIS › *Barèmes* : ce qui se décide une fois pour l'année
 * (chantier 0.22). Chaque section se tait pour qui sa route refuse.
 */
export function SisBaremesSettings() {
  return (
    <div className="space-y-8">
      <Baremes />
      <GrilleColles />
    </div>
  );
}

function ReglagesDuCentre({ partie }: { partie: 'centre' | 'absences' }) {
  const t = useTranslations('settings.sis');
  const [configuration, setConfiguration] = useState<Configuration | null>(null);
  const [delai, setDelai] = useState('');
  const [pages, setPages] = useState('');
  const [etat, setEtat] = useState<'chargement' | 'pret' | 'envoi' | 'enregistre'>('chargement');
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch('/api/sis/parametres', { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(corps.error ?? 'indisponible');
        setEtat('pret');
        return;
      }

      const corps = (await r.json()) as Configuration;
      setConfiguration(corps);
      setDelai(String(corps.delaiJustificationHeures));
      setPages(String(corps.scanPagesMax));
      setEtat('pret');
    } catch {
      setErreur('indisponible');
      setEtat('pret');
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const enregistrer = useCallback(async (champs: Record<string, number>) => {
    setEtat('envoi');
    setErreur(null);

    try {
      const r = await apiFetch('/api/sis/parametres', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(champs)
      });

      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(corps.error ?? 'indisponible');
        setEtat('pret');
        return;
      }

      setConfiguration({ ...(await r.json()), peutEcrire: true });
      setEtat('enregistre');
    } catch {
      setErreur('indisponible');
      setEtat('pret');
    }
  }, []);

  if (etat === 'chargement') {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const peutEcrire = !!configuration?.peutEcrire;
  const modifie = configuration && delai !== String(configuration.delaiJustificationHeures);

  return (
    <div className="space-y-6">
      {partie === 'absences' && (
        <SettingsSection title={t('absences_title')} description={t('absences_description')}>
          <div className="space-y-3">
            <label className="block space-y-1 max-w-xs">
              <span className="text-sm">{t('delai_label')}</span>
              <input
                type="number"
                min={1}
                max={8760}
                value={delai}
                disabled={!peutEcrire || etat === 'envoi'}
                onChange={(e) => {
                  setDelai(e.target.value);
                  setEtat('pret');
                }}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm disabled:opacity-60"
              />
            </label>

            {/* Ce que le chiffre veut dire, en toutes lettres. Un « 48 » seul
                laisse la question ouverte : quarante-huit heures depuis quoi ? */}
            <p className="text-xs text-muted-foreground max-w-prose">{t('delai_aide')}</p>

            {peutEcrire && (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => void enregistrer({ delaiJustificationHeures: Number(delai) })}
                  disabled={!modifie || etat === 'envoi'}
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
                >
                  {etat === 'envoi' && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t('enregistrer')}
                </button>
                {etat === 'enregistre' && (
                  <span role="status" className="text-xs text-muted-foreground">
                    {t('enregistre')}
                  </span>
                )}
              </div>
            )}

            {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
          </div>
        </SettingsSection>
      )}

      {partie === 'centre' && (
        <SettingsSection title={t('fuseau_title')} description={t('fuseau_description')}>
          {/* **Le fuseau se montre, il ne se règle pas ici.** Le changer
              déplacerait toutes les heures déjà posées — une bascule, pas une
              préférence. Il se pose à l'ouverture du centre. */}
          <p className="text-sm tabular-nums">{configuration?.fuseau ?? '—'}</p>
        </SettingsSection>
      )}

      {partie === 'centre' && (
        <SettingsSection title={t('scan_title')}>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block space-y-1 w-40">
              <span className="text-sm">{t('scan_pages_label')}</span>
              <input
                type="number"
                min={1}
                max={20}
                value={pages}
                disabled={!peutEcrire || etat === 'envoi'}
                onChange={(e) => {
                  setPages(e.target.value);
                  setEtat('pret');
                }}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums disabled:opacity-60"
              />
            </label>
            {peutEcrire && (
              <button
                onClick={() => void enregistrer({ scanPagesMax: Number(pages) })}
                disabled={!configuration || pages === String(configuration.scanPagesMax) || etat === 'envoi'}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
              >
                {etat === 'envoi' && <Loader2 className="w-4 h-4 animate-spin" />}
                {t('enregistrer')}
              </button>
            )}
          </div>
          {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
        </SettingsSection>
      )}
    </div>
  );
}
