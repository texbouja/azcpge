"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { cn } from "@/lib/utils";
import { Lettres, type EtatDesLettres } from "@/components/sis/recommandations-lettres";

/**
 * **Les lettres de recommandation** (chantier 0.97). *Lettres* pour tous —
 * chacun y voit ce qui le concerne ; la bibliothèque (modèles, organismes,
 * établissements) à la direction, en lecture à la scolarité.
 */
interface Modele {
  id: string;
  nom: string;
  organismeId: string | null;
  organisme: string | null;
  enseignantId: string | null;
  enseignant: string | null;
  nomDuFichier: string;
  deposeLe: string;
  perdu: boolean;
  champs: { connus: string[]; inconnus: string[] } | null;
}

interface Etat {
  peutEcrire: boolean;
  annee: string;
  etablissements: Array<{ id: string; nom: string; eleves: number; deuxiemeAnnee: number }>;
  sansEtablissement: { eleves: number; deuxiemeAnnee: number };
  modeles: Modele[];
  organismes: Array<{ id: string; nom: string; modeles: number }>;
  enseignants: Array<{ id: string; nom: string }>;
}

type Onglet = "lettres" | "modeles" | "organismes" | "etablissements";

const entetes = () => getActiveAccountSlotHeaders();
const json = () => ({ "Content-Type": "application/json", ...entetes() });

export function Recommandations() {
  const t = useTranslations("sis");
  const [lettres, setLettres] = useState<EtatDesLettres | null>(null);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [onglet, setOnglet] = useEtatDeLEcran("onglet", "lettres");
  const { dialogProps, confirm } = useConfirmDialog();

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/recommandations/lettres", { headers: entetes() });
      if (!r.ok) {
        setErreur(r.status === 404 ? "sans_acces" : "indisponible");
        return;
      }
      const l = (await r.json()) as EtatDesLettres;
      setLettres(l);
      // La bibliothèque : à la direction et à la scolarité seules.
      if (l.vue === "direction" || l.vue === "scolarite") {
        const b = await apiFetch("/api/sis/recommandations", { headers: entetes() });
        if (b.ok) setEtat((await b.json()) as Etat);
      }
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  /** Un geste : la réponse dit l'erreur, ou recharge. */
  const agir = useCallback(
    async (adresse: string, init: RequestInit) => {
      const r = await apiFetch(adresse, init).catch(() => null);
      if (!r?.ok) {
        const c = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
        setErreur(c.error ?? "indisponible");
        return false;
      }
      setErreur(null);
      await charger();
      return true;
    },
    [charger]
  );

  if (!lettres) {
    return erreur ? (
      <p role="alert" className="mx-4 mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
        {t(`erreur_${erreur}`)}
      </p>
    ) : (
      <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
    );
  }

  const onglets: Onglet[] = etat ? ["lettres", "modeles", "organismes", "etablissements"] : ["lettres"];
  const choisi: Onglet = onglets.includes(onglet as Onglet) ? (onglet as Onglet) : "lettres";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConfirmDialog {...dialogProps} />
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 pt-3">
        <h2 className="hidden pb-2 text-base font-semibold sm:block">{t("ecran_recommandations")}</h2>
        <div role="tablist" className={cn("flex gap-1 overflow-x-auto", onglets.length === 1 && "hidden")}>
          {onglets.map((o) => (
            <button
              key={o}
              type="button"
              role="tab"
              aria-selected={choisi === o}
              onClick={() => setOnglet(o)}
              className={cn(
                "-mb-px border-b-2 px-3 pb-2 text-sm",
                choisi === o ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`recommandations_onglet_${o}`)}
            </button>
          ))}
        </div>
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t.has(`recommandations_erreur_${erreur}`) ? t(`recommandations_erreur_${erreur}`) : t.has(`erreur_${erreur}`) ? t(`erreur_${erreur}`) : t("erreur_indisponible")}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
        {choisi === "lettres" || !etat ? (
          <Lettres etat={lettres} agir={agir} confirm={confirm} signaler={setErreur} />
        ) : choisi === "modeles" ? (
          <Modeles etat={etat} agir={agir} confirm={confirm} />
        ) : choisi === "organismes" ? (
          <Organismes etat={etat} agir={agir} confirm={confirm} />
        ) : (
          <Etablissements etat={etat} agir={agir} />
        )}
      </div>
    </div>
  );
}

type Agir = (adresse: string, init: RequestInit) => Promise<boolean>;
type Confirmer = ReturnType<typeof useConfirmDialog>["confirm"];

const champ = "rounded-md border border-border bg-background px-2 py-1 text-sm";

/** Un texte qui part à la sortie du champ, s'il a changé. */
function TexteAPoser({ valeur, onPose, desactive, className, label }: { valeur: string; onPose: (v: string) => void; desactive?: boolean; className?: string; label: string }) {
  const [texte, setTexte] = useState(valeur);
  useEffect(() => setTexte(valeur), [valeur]);
  return (
    <input
      aria-label={label}
      value={texte}
      disabled={desactive}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={() => texte.trim() !== valeur.trim() && onPose(texte.trim())}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className={cn(champ, className)}
    />
  );
}

function Modeles({ etat, agir, confirm }: { etat: Etat; agir: Agir; confirm: Confirmer }) {
  const t = useTranslations("sis");
  const fichier = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);

  const deposer = async (liste: FileList | null) => {
    if (!liste?.length) return;
    setEnvoi(true);
    for (const f of Array.from(liste)) {
      const corps = new FormData();
      corps.set("fichier", f);
      await agir("/api/sis/recommandations/modeles", { method: "POST", headers: entetes(), body: corps });
    }
    setEnvoi(false);
    if (fichier.current) fichier.current.value = "";
  };

  const viser = (m: Modele, change: Partial<Pick<Modele, "nom" | "organismeId" | "enseignantId">>) =>
    agir("/api/sis/recommandations/modeles", {
      method: "PATCH",
      headers: json(),
      body: JSON.stringify({ id: m.id, nom: m.nom, organismeId: m.organismeId, enseignantId: m.enseignantId, ...change }),
    });

  const retirer = async (m: Modele) => {
    const oui = await confirm({ title: t("recommandations_retirer_modele"), message: m.nom, confirmText: t("recommandations_retirer"), variant: "destructive" });
    if (oui) await agir(`/api/sis/recommandations/modeles?id=${encodeURIComponent(m.id)}`, { method: "DELETE", headers: entetes() });
  };

  const telecharger = async (m: Modele) => {
    const r = await apiFetch(`/api/sis/recommandations/modeles/${encodeURIComponent(m.id)}`, { headers: entetes() }).catch(() => null);
    if (!r?.ok) return;
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = m.nomDuFichier;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {etat.peutEcrire && (
          <>
            <button
              type="button"
              onClick={() => fichier.current?.click()}
              disabled={envoi}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50 ms-auto"
            >
              {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {t("recommandations_deposer")}
            </button>
            <input
              ref={fichier}
              type="file"
              multiple
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => void deposer(e.target.files)}
            />
          </>
        )}
      </div>

      {etat.modeles.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("recommandations_aucun_modele")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {etat.modeles.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center">
              <TexteAPoser
                label={t("recommandations_nom")}
                valeur={m.nom}
                desactive={!etat.peutEcrire}
                className="w-full lg:w-72"
                onPose={(v) => v && void viser(m, { nom: v })}
              />
              <div className="flex min-w-0 flex-wrap gap-2 [&_select]:min-w-0 [&_select]:max-w-full">
                <select
                  aria-label={t("recommandations_enseignant")}
                  value={m.enseignantId ?? ""}
                  disabled={!etat.peutEcrire}
                  onChange={(e) => void viser(m, { enseignantId: e.target.value || null })}
                  className={champ}
                >
                  <option value="">{t("recommandations_tout_enseignant")}</option>
                  {etat.enseignants.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nom}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t("recommandations_organisme")}
                  value={m.organismeId ?? ""}
                  disabled={!etat.peutEcrire}
                  onChange={(e) => void viser(m, { organismeId: e.target.value || null })}
                  className={champ}
                >
                  <option value="">{t("recommandations_tout_organisme")}</option>
                  {etat.organismes.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nom}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-1 flex-wrap items-center gap-1 text-xs">
                {m.perdu ? (
                  <span className="text-destructive">{t("recommandations_fichier_perdu")}</span>
                ) : (
                  <>
                    <span className="text-muted-foreground">{t("recommandations_champs")}</span>
                    {(m.champs?.connus ?? []).map((c) => (
                      <span key={c} title={t(`recommandations_champ_${c}_aide`)} className="cursor-default text-muted-foreground">
                        {t(`recommandations_champ_${c}`)}
                      </span>
                    ))}
                    {(m.champs?.inconnus ?? []).map((c) => (
                      <span key={c} title={t("recommandations_champ_inconnu")} className="cursor-default text-destructive">
                        [{c}]
                      </span>
                    ))}
                  </>
                )}
              </div>
              <div className="flex items-center gap-1 self-end lg:self-auto">
                {!m.perdu && (
                  <button type="button" onClick={() => void telecharger(m)} title={m.nomDuFichier} aria-label={t("recommandations_telecharger")} className="rounded-md p-1.5 hover:bg-muted">
                    <Download className="h-4 w-4" />
                  </button>
                )}
                {etat.peutEcrire && (
                  <button type="button" onClick={() => void retirer(m)} aria-label={t("recommandations_retirer")} title={t("recommandations_retirer")} className="rounded-md p-1.5 text-destructive hover:bg-muted">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Organismes({ etat, agir, confirm }: { etat: Etat; agir: Agir; confirm: Confirmer }) {
  const t = useTranslations("sis");
  const [nouveau, setNouveau] = useState("");

  const ajouter = async () => {
    if (!nouveau.trim()) return;
    if (await agir("/api/sis/recommandations/organismes", { method: "POST", headers: json(), body: JSON.stringify({ nom: nouveau.trim() }) })) setNouveau("");
  };

  const retirer = async (o: Etat["organismes"][number]) => {
    const oui = await confirm({ title: t("recommandations_retirer_organisme"), message: o.nom, confirmText: t("recommandations_retirer"), variant: "destructive" });
    if (oui) await agir(`/api/sis/recommandations/organismes?id=${encodeURIComponent(o.id)}`, { method: "DELETE", headers: entetes() });
  };

  return (
    <div className="max-w-2xl space-y-4">
      {etat.peutEcrire && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void ajouter();
          }}
        >
          <input aria-label={t("recommandations_organisme")} value={nouveau} onChange={(e) => setNouveau(e.target.value)} className={cn(champ, "min-w-0 flex-1")} />
          <button type="submit" disabled={!nouveau.trim()} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            <Plus className="h-4 w-4" />
            {t("recommandations_ajouter")}
          </button>
        </form>
      )}
      {etat.organismes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("recommandations_aucun_organisme")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {etat.organismes.map((o) => (
            <li key={o.id} className="flex items-center gap-2 p-2">
              <TexteAPoser
                label={t("recommandations_organisme")}
                valeur={o.nom}
                desactive={!etat.peutEcrire}
                className="min-w-0 flex-1"
                onPose={(v) => v && void agir("/api/sis/recommandations/organismes", { method: "PATCH", headers: json(), body: JSON.stringify({ id: o.id, nom: v }) })}
              />
              <span className="w-20 shrink-0 text-end text-xs tabular-nums text-muted-foreground">{t("recommandations_n_modeles", { n: o.modeles })}</span>
              {etat.peutEcrire && (
                <button
                  type="button"
                  onClick={() => void retirer(o)}
                  disabled={o.modeles > 0}
                  aria-label={t("recommandations_retirer")}
                  title={o.modeles > 0 ? t("recommandations_organisme_employe") : t("recommandations_retirer")}
                  className="rounded-md p-1.5 text-destructive hover:bg-muted disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** **Les établissements** : le nom officiel que prend `[Nom de l’établissement]`, et leurs élèves de l'année. */
function Etablissements({ etat, agir }: { etat: Etat; agir: Agir }) {
  const t = useTranslations("sis");
  return (
    <div className="max-w-2xl space-y-3">
      <ul className="divide-y divide-border rounded-md border border-border">
        {etat.etablissements.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-2 p-2">
            <TexteAPoser
              label={t("recommandations_etablissement")}
              valeur={e.nom}
              desactive={!etat.peutEcrire}
              className="min-w-0 flex-1"
              onPose={(v) => v && void agir("/api/sis/recommandations", { method: "PUT", headers: json(), body: JSON.stringify({ etablissementId: e.id, nom: v }) })}
            />
            <span className="text-xs tabular-nums text-muted-foreground" title={t("recommandations_eleves_aide", { annee: etat.annee })}>
              {t("recommandations_n_eleves", { n: e.eleves, deux: e.deuxiemeAnnee })}
            </span>
          </li>
        ))}
      </ul>
      {etat.sansEtablissement.eleves > 0 && (
        <p className="text-xs tabular-nums text-destructive">
          {t("recommandations_sans_etablissement", { n: etat.sansEtablissement.eleves })}
        </p>
      )}
    </div>
  );
}
