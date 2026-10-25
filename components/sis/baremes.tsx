"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Loader2, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { SettingsSection } from "@/components/settings/settings-section";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Le catalogue des barèmes** (règle 12) — une section des Réglages › SIS
 * (chantier 0.22) : une donnée de l'année, pas un écran du quotidien.
 *
 * **Il ne décide de rien.** Un barème ne s'adopte pas et ne s'attache à
 * rien : il sert à *ne pas saisir quarante nombres à la main*. Le conseil en
 * charge un, les coefficients se déroulent dans sa page, et ce sont dès lors
 * ses nombres à lui.
 *
 * **Éditer, ce n'est pas seulement changer un chiffre** : c'est **ajouter les
 * matières qui manquent**. Un barème de concours ne couvre jamais tout ce que
 * le centre enseigne.
 */
interface Ligne {
  matiereId: string;
  matiere: string;
  matiereCourt: string | null;
  coefficient: string;
  intituleSource: string | null;
}

interface Bareme {
  id: string;
  ecole: string | null;
  filiere: string;
  libelle: string;
  source: string | null;
  aVerifier: boolean;
  /** Le barème par défaut de sa filière (0.04.5). */
  parDefaut: boolean;
  lignes: Ligne[];
}

interface Matiere {
  id: string;
  nom: string;
  nomCourt: string | null;
}

interface Etat {
  filieres: string[];
  matieres: Matiere[];
  baremes: Bareme[];
  peutEcrire: boolean;
}

export function Baremes() {
  const t = useTranslations("sis");
  const tr = useTranslations("settings.sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Sans droit sur l'écran, la section ne se montre pas du tout.
  const [ferme, setFerme] = useState(false);
  const [filiere, setFiliere] = useEtatDeLEcran("filiere");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [creation, setCreation] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/baremes", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        if (r.status === 404) setFerme(true);
        else setErreur(c.error ?? "indisponible");
        return;
      }

      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const appeler = useCallback(
    async (chemin: string, methode: string, corps?: unknown) => {
      const r = await apiFetch(chemin, {
        method: methode,
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: corps === undefined ? undefined : JSON.stringify(corps),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(c.error ?? "indisponible");
        return false;
      }

      setErreur(null);
      await charger();
      return true;
    },
    [charger]
  );

  if (ferme) return null;

  const montres = etat?.baremes.filter((b) => !filiere || b.filiere === filiere) ?? [];

  return (
    <SettingsSection title={tr("baremes_title")}>
      {!etat ? (
        erreur ? (
          <p role="alert" className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>
        ) : (
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        )
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filiere}
              onChange={(e) => setFiliere(e.target.value)}
              className="rounded-md border border-border bg-background px-2 py-1 text-xs"
            >
              <option value="">{t("baremes_toutes_filieres")}</option>
              {etat.filieres.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            {etat.peutEcrire && (
              <button
                onClick={() => setCreation((v) => !v)}
                title={t("baremes_ajouter_aide")}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
              >
                <Plus className="w-3.5 h-3.5" />
                {t("baremes_ajouter")}
              </button>
            )}
          </div>

          {erreur && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
              {t(`erreur_${erreur}`)}
            </p>
          )}

          {creation && (
            <Creation
              filieres={etat.filieres}
              onCree={async (corps) => {
                if (await appeler("/api/sis/baremes", "POST", corps)) setCreation(false);
              }}
              onAnnule={() => setCreation(false)}
            />
          )}

          {montres.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("baremes_aucun")}</p>
          ) : (
            <ul className="space-y-1">
              {montres.map((b) => (
                <li key={b.id} className="rounded-md border border-border">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm">
                    <button
                      onClick={() => setOuvert((o) => (o === b.id ? null : b.id))}
                      title={t(ouvert === b.id ? "devoirs_replier" : "devoirs_derouler")}
                      aria-expanded={ouvert === b.id}
                      className="-ms-1 rounded-md p-1 text-muted-foreground hover:bg-muted"
                    >
                      {ouvert === b.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>

                    <span className="rounded border border-border px-1.5 py-0.5 text-xs">{b.filiere}</span>
                    <span className="font-medium">{b.libelle}</span>
                    {b.ecole && <span className="text-muted-foreground">{b.ecole}</span>}

                    {/* **Une donnée, pas un avertissement.** Tant que personne
                        n'a confronté le barème à sa publication, il le dit. */}
                    {b.aVerifier && (
                      <span className="text-xs text-destructive" title={t("baremes_a_verifier_aide")}>
                        {t("baremes_a_verifier")}
                      </span>
                    )}
                    {b.parDefaut && (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary" title={t("baremes_par_defaut_aide")}>
                        {t("baremes_par_defaut")}
                      </span>
                    )}

                    <span className="ms-auto text-xs tabular-nums text-muted-foreground" title={t("baremes_compte_aide")}>
                      {b.lignes.length}
                    </span>
                  </div>

                  {ouvert === b.id && (
                    <Editeur
                      bareme={b}
                      matieres={etat.matieres}
                      peutEcrire={etat.peutEcrire}
                      onAppel={appeler}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </SettingsSection>
  );
}

/** Un barème naît **vide et à vérifier** : on le remplit ensuite, matière par matière. */
function Creation({
  filieres,
  onCree,
  onAnnule,
}: {
  filieres: string[];
  onCree: (corps: Record<string, string>) => Promise<void>;
  onAnnule: () => void;
}) {
  const t = useTranslations("sis");
  const [filiere, setFiliere] = useState(filieres[0] ?? "MP");
  const [libelle, setLibelle] = useState("");
  const [ecole, setEcole] = useState("");
  const [source, setSource] = useState("");

  const champ = "rounded-md border border-border bg-background px-2 py-1 text-sm";

  return (
    <div className="rounded-md border border-border p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select value={filiere} onChange={(e) => setFiliere(e.target.value)} className={champ}>
          {filieres.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <input
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          placeholder={t("baremes_libelle")}
          className={cn(champ, "flex-1 min-w-40")}
        />

        <input
          value={ecole}
          onChange={(e) => setEcole(e.target.value)}
          placeholder={t("baremes_ecole")}
          title={t("baremes_ecole_aide")}
          className={cn(champ, "w-40")}
        />
      </div>

      <input
        value={source}
        onChange={(e) => setSource(e.target.value)}
        placeholder={t("baremes_source")}
        title={t("baremes_source_aide")}
        className={cn(champ, "w-full")}
      />

      <div className="flex items-center gap-2">
        <button onClick={onAnnule} className="rounded-md px-3 py-1.5 text-sm hover:bg-muted">
          {t("annuler")}
        </button>

        <button
          onClick={() => onCree({ filiere, libelle, ecole, source })}
          disabled={!libelle.trim()}
          className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-40"
        >
          {t("baremes_creer")}
        </button>
      </div>
    </div>
  );
}

/**
 * **L'éditeur.** Il sait **ajouter une matière** autant que corriger un
 * nombre — sans quoi tout le reste tombe : un barème de concours ne couvre
 * jamais tout ce que le centre enseigne.
 */
function Editeur({
  bareme,
  matieres,
  peutEcrire,
  onAppel,
}: {
  bareme: Bareme;
  matieres: Matiere[];
  peutEcrire: boolean;
  onAppel: (chemin: string, methode: string, corps?: unknown) => Promise<boolean>;
}) {
  const t = useTranslations("sis");
  const [ajout, setAjout] = useState("");
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();

  const absentes = matieres.filter((m) => !bareme.lignes.some((l) => l.matiereId === m.id));

  return (
    <div className="border-t border-border px-3 py-2 space-y-2">
      <ConfirmDialog {...confirmation} />
      {bareme.source && (
        <p className="text-xs text-muted-foreground break-all" title={t("baremes_source_aide")}>
          {bareme.source}
        </p>
      )}

      {bareme.lignes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("baremes_sans_matiere")}</p>
      ) : (
        <ul className="space-y-1">
          {bareme.lignes.map((l) => (
            <li key={l.matiereId} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="min-w-32 flex-1">{l.matiere}</span>

              {/* Le nom de l'épreuve chez l'école : sans lui, la
                  transcription ne se relit pas. */}
              {l.intituleSource && (
                <span className="text-xs text-muted-foreground">{l.intituleSource}</span>
              )}

              {peutEcrire ? (
                <Poids
                  valeur={l.coefficient}
                  onPose={(coefficient) =>
                    onAppel(`/api/sis/baremes/${bareme.id}`, "PATCH", {
                      matiereId: l.matiereId,
                      coefficient,
                    })
                  }
                />
              ) : (
                <span className="w-16 text-sm tabular-nums text-end">×{l.coefficient}</span>
              )}

              {peutEcrire && (
                <button
                  onClick={async () => {
                    if (await demander({ title: t("retirer"), message: l.matiere, confirmText: t("retirer"), variant: "destructive" }))
                      onAppel(`/api/sis/baremes/${bareme.id}`, "PATCH", { matiereId: l.matiereId, coefficient: null });
                  }}
                  title={t("baremes_retirer_matiere_aide")}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {peutEcrire && absentes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <select
            value={ajout}
            onChange={(e) => setAjout(e.target.value)}
            className="rounded-md border border-border bg-background px-2 py-1 text-xs"
          >
            <option value="">{t("baremes_ajouter_matiere")}</option>
            {absentes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </select>

          <button
            onClick={async () => {
              if (!ajout) return;
              // Un poids de 1,00 par défaut : c'est le cas courant, et
              // l'exiger obligerait à taper avant de pouvoir voir.
              if (await onAppel(`/api/sis/baremes/${bareme.id}`, "PATCH", { matiereId: ajout, coefficient: "1" }))
                setAjout("");
            }}
            disabled={!ajout}
            className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
          >
            {t("baremes_ajouter_matiere_court")}
          </button>
        </div>
      )}

      {peutEcrire && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
          {/* **Seul un humain lève le doute** : jamais l'application. */}
          <label className="inline-flex items-center gap-1.5 text-xs" title={t("baremes_verifie_aide")}>
            <input
              type="checkbox"
              checked={!bareme.aVerifier}
              onChange={() =>
                onAppel(`/api/sis/baremes/${bareme.id}`, "PATCH", { aVerifier: !bareme.aVerifier ? true : false })
              }
            />
            <span className="text-muted-foreground">{t("baremes_verifie")}</span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs" title={t("baremes_par_defaut_aide")}>
            <input
              type="checkbox"
              checked={bareme.parDefaut}
              onChange={() => onAppel(`/api/sis/baremes/${bareme.id}`, "PATCH", { parDefaut: !bareme.parDefaut })}
            />
            <span className="text-muted-foreground">{t("baremes_par_defaut")}</span>
          </label>

          <button
            onClick={async () => {
              if (await demander({ title: t("retirer"), message: bareme.libelle, confirmText: t("retirer"), variant: "destructive" }))
                onAppel(`/api/sis/baremes/${bareme.id}`, "DELETE");
            }}
            title={t("baremes_retirer_aide")}
            className="ms-auto rounded-md border border-border px-2 py-1 text-xs text-destructive hover:bg-muted"
          >
            {t("baremes_retirer")}
          </button>
        </div>
      )}
    </div>
  );
}

/** Le poids d'une matière. Il part **à la sortie** du champ, comme les autres nombres. */
function Poids({ valeur, onPose }: { valeur: string; onPose: (v: string) => Promise<boolean> }) {
  const t = useTranslations("sis");
  const [saisi, setSaisi] = useState(valeur);

  useEffect(() => {
    setSaisi(valeur);
  }, [valeur]);

  return (
    <input
      inputMode="decimal"
      value={saisi}
      title={t("baremes_coefficient_aide")}
      onChange={(e) => setSaisi(e.target.value)}
      onBlur={() => {
        if (saisi !== valeur) onPose(saisi);
      }}
      className="w-16 rounded-md border border-border bg-background px-1.5 py-0.5 text-sm tabular-nums text-center"
    />
  );
}
