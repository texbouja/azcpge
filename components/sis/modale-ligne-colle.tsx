"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";
import { groupesEnOrdre, rotationDeduite } from "@/lib/sis/colloscope-ligne";

/**
 * **Corriger une ligne du colloscope** (chantier 0.22, lot 3.1) : sa
 * rotation, une colonne par semaine du cycle, et ses créneaux. Le vide vaut
 * `A DEF`. Enregistrer n'écrit que le colloscope ; l'emploi du temps attend
 * *Intégrer*.
 */
export interface CreneauEdite {
  id: string | null;
  matiereId: string;
  colleurId: string | null;
  jour: number | null;
  debut: string | null;
  salle: string | null;
}

export interface LigneEditee {
  id: string;
  rang: number;
  rotation: string[];
  creneaux: CreneauEdite[];
}

export interface ChoixDeLaLigne {
  groupes: string[];
  matieres: Array<{ id: string; nom: string }>;
  /** Chaque colleur, avec les matières qu'il peut coller. */
  colleurs: Array<{ id: string; nom: string; matieres: string[] }>;
}

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const MAX_CRENEAUX = 4;

export function ModaleLigneColle({
  ligne,
  choix,
  onFerme,
  onEcrite,
}: {
  ligne: LigneEditee;
  choix: ChoixDeLaLigne;
  onFerme: () => void;
  onEcrite: () => void;
}) {
  const t = useTranslations("sis");
  const [rotation, setRotation] = useState(ligne.rotation);
  const [creneaux, setCreneaux] = useState(ligne.creneaux);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  const champ = (nom: string) =>
    cn(
      "w-full min-w-0 rounded-md border bg-background px-2 py-1.5 text-sm",
      champsFautifs.includes(nom) ? "border-red-500" : "border-border"
    );

  const corriger = (i: number, plus: Partial<CreneauEdite>) =>
    setCreneaux((avant) => avant.map((c, j) => (j === i ? { ...c, ...plus } : c)));

  const colleursDe = (matiereId: string) => choix.colleurs.filter((p) => p.matieres.includes(matiereId));

  /** Changer de matière vide le colleur quand il ne la colle pas. */
  const changerDeMatiere = (i: number, matiereId: string) =>
    setCreneaux((avant) =>
      avant.map((c, j) =>
        j !== i
          ? c
          : { ...c, matiereId, colleurId: c.colleurId && colleursDe(matiereId).some((p) => p.id === c.colleurId) ? c.colleurId : null }
      )
    );

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);

    try {
      const r = await apiFetch(`/api/sis/colloscope/lignes/${ligne.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ rotation, creneaux }),
      });
      if (r.ok) {
        onEcrite();
        return;
      }
      const c = (await r.json().catch(() => ({}))) as { error?: string; champs?: string[] };
      setErreur(c.error ?? "indisponible");
      setChampsFautifs(c.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <Superposition>
      <form
        onSubmit={envoyer}
        className="w-full max-w-2xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("colloscope_ligne", { n: ligne.rang })}</h2>
        </header>

        <div className="space-y-4 px-4 py-4">
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">{t("colloscope_rotation")}</legend>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {rotation.map((g, i) => (
                <label key={i} className="block space-y-0.5">
                  <span className="block text-center text-[11px] tabular-nums text-muted-foreground" title={t("colloscope_semaine_aide")}>
                    {t("colloscope_semaine", { n: i + 1 })}
                  </span>
                  <select
                    value={g}
                    onChange={(e) => setRotation((avant) => avant.map((x, j) => (j === i ? e.target.value : x)))}
                    className={cn(champ(`rotation.${i}`), "px-1 text-center")}
                  >
                    {!choix.groupes.includes(g) && <option value={g}>{g}</option>}
                    {choix.groupes.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-xs text-muted-foreground">{t("colloscope_creneaux")}</legend>
            {creneaux.map((c, i) => (
              <div key={c.id ?? `nouveau-${i}`} className="grid grid-cols-2 gap-2 rounded-md border border-border p-2 sm:grid-cols-12">
                <select
                  value={c.matiereId}
                  onChange={(e) => changerDeMatiere(i, e.target.value)}
                  aria-label={t("champ_matiere")}
                  className={cn(champ(`creneaux.${i}.matiereId`), "sm:col-span-4")}
                >
                  {choix.matieres.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nom}
                    </option>
                  ))}
                </select>
                <select
                  value={c.colleurId ?? ""}
                  onChange={(e) => corriger(i, { colleurId: e.target.value || null })}
                  aria-label={t("champ_colleur")}
                  className={cn(champ(`creneaux.${i}.colleurId`), "sm:col-span-8")}
                >
                  <option value="">{t("colloscope_a_def")}</option>
                  {colleursDe(c.matiereId).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                    </option>
                  ))}
                </select>
                <select
                  value={c.jour ?? ""}
                  onChange={(e) => corriger(i, { jour: e.target.value ? Number(e.target.value) : null })}
                  aria-label={t("champ_jour")}
                  className={cn(champ(`creneaux.${i}.jour`), "sm:col-span-3")}
                >
                  <option value="">{t("colloscope_a_def")}</option>
                  {JOURS.map((j, k) => (
                    <option key={j} value={k + 1}>
                      {t(j)}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={c.debut ?? ""}
                  onChange={(e) => corriger(i, { debut: e.target.value || null })}
                  aria-label={t("champ_heure_debut")}
                  className={cn(champ(`creneaux.${i}.debut`), "sm:col-span-3")}
                />
                <input
                  value={c.salle ?? ""}
                  onChange={(e) => corriger(i, { salle: e.target.value || null })}
                  placeholder={t("champ_salle")}
                  aria-label={t("champ_salle")}
                  className={cn(champ(`creneaux.${i}.salle`), "sm:col-span-5")}
                />
                <button
                  type="button"
                  onClick={() => setCreneaux((avant) => avant.filter((_, j) => j !== i))}
                  disabled={creneaux.length === 1}
                  title={t("colloscope_creneau_retirer")}
                  aria-label={t("colloscope_creneau_retirer")}
                  className="inline-flex items-center justify-center rounded-md border border-border px-2 py-1.5 text-destructive hover:bg-muted disabled:opacity-40 sm:col-span-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {creneaux.length < MAX_CRENEAUX && (
              <button
                type="button"
                onClick={() =>
                  setCreneaux((avant) => [
                    ...avant,
                    { id: null, matiereId: choix.matieres[0]?.id ?? "", colleurId: null, jour: null, debut: null, salle: null },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs hover:bg-muted"
              >
                <Plus className="w-3.5 h-3.5" />
                {t("colloscope_creneau_ajouter")}
              </button>
            )}
          </fieldset>

          {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}

/**
 * **Ajouter une colle** (chantier 0.22.3) : un créneau, et le groupe de la
 * première semaine. La rotation s'en déduit — celle de la ligne qui commence
 * par ce groupe, ou la rotation circulaire — et se montre avant d'écrire.
 */
export interface ClasseDuColloscope {
  classeId: string;
  classe: string;
  colonnes: number;
  groupes: string[];
  lignes: ReadonlyArray<{ rang: number; rotation: string[] }>;
}

export function ModaleColle({
  classes,
  classeId: classeDOuverture,
  nature,
  choix,
  matiere,
  onFerme,
  onEcrite,
}: {
  /** Les classes qui ont un colloscope de cette nature. */
  classes: ClasseDuColloscope[];
  /** La classe montrée à l'ouverture. */
  classeId: string;
  nature: string;
  choix: Omit<ChoixDeLaLigne, "groupes">;
  /** La matière du filtre, s'il y en a une. */
  matiere: string;
  onFerme: () => void;
  /** La classe où la colle s'est écrite. */
  onEcrite: (classeId: string) => void;
}) {
  const t = useTranslations("sis");
  const [classeId, setClasseId] = useState(classeDOuverture);
  const classe = classes.find((c) => c.classeId === classeId) ?? classes[0];
  const groupes = groupesEnOrdre(classe?.groupes ?? []);
  const [groupe, setGroupe] = useState(groupes[0] ?? "");
  const [creneau, setCreneau] = useState<Omit<CreneauEdite, "id">>({
    matiereId: choix.matieres.some((m) => m.id === matiere) ? matiere : (choix.matieres[0]?.id ?? ""),
    colleurId: null,
    jour: null,
    debut: null,
    salle: null,
  });
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  const champ = (nom: string) =>
    cn(
      "w-full min-w-0 rounded-md border bg-background px-2 py-1.5 text-sm",
      champsFautifs.includes(nom) ? "border-red-500" : "border-border"
    );
  const corriger = (plus: Partial<Omit<CreneauEdite, "id">>) => setCreneau((avant) => ({ ...avant, ...plus }));
  const colleurs = choix.colleurs.filter((p) => p.matieres.includes(creneau.matiereId));
  const deduite = classe && groupes.includes(groupe) ? rotationDeduite(groupe, groupes, classe.colonnes, classe.lignes) : null;

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);
    try {
      const r = await apiFetch(`/api/sis/colloscope/${classe.classeId}/colles?nature=${nature}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ groupe, ...creneau }),
      });
      if (r.ok) {
        onEcrite(classe.classeId);
        return;
      }
      const c = (await r.json().catch(() => ({}))) as { error?: string; champs?: string[] };
      setErreur(c.error ?? "indisponible");
      setChampsFautifs(c.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const etiquette = "block space-y-1 text-xs text-muted-foreground";

  return (
    <Superposition>
      <form onSubmit={envoyer} className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg">
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("colloscope_colle_ajouter")}</h2>
        </header>

        <div className="grid grid-cols-2 gap-3 px-4 py-4">
          <label className={cn(etiquette, "col-span-2")}>
            <span>{t("champ_classe")}</span>
            <select
              value={classe?.classeId ?? ""}
              onChange={(e) => {
                const autre = classes.find((c) => c.classeId === e.target.value);
                setClasseId(e.target.value);
                // Les groupes sont ceux de la classe : on repart du premier.
                setGroupe(groupesEnOrdre(autre?.groupes ?? [])[0] ?? "");
              }}
              className={champ("classe")}
            >
              {classes.map((c) => (
                <option key={c.classeId} value={c.classeId}>
                  {c.classe}
                </option>
              ))}
            </select>
          </label>
          <label className={cn(etiquette, "col-span-2 sm:col-span-1")}>
            <span>{t("champ_matiere")}</span>
            <select
              value={creneau.matiereId}
              onChange={(e) => {
                const matiereId = e.target.value;
                // Changer de matière vide le colleur quand il ne la colle pas.
                const garde = choix.colleurs.some((p) => p.id === creneau.colleurId && p.matieres.includes(matiereId));
                corriger({ matiereId, colleurId: garde ? creneau.colleurId : null });
              }}
              className={champ("matiereId")}
            >
              {choix.matieres.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nom}
                </option>
              ))}
            </select>
          </label>
          <label className={cn(etiquette, "col-span-2 sm:col-span-1")}>
            <span>{t("champ_colleur")}</span>
            <select value={creneau.colleurId ?? ""} onChange={(e) => corriger({ colleurId: e.target.value || null })} className={champ("colleurId")}>
              <option value="">{t("colloscope_a_def")}</option>
              {colleurs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
          </label>

          <label className={cn(etiquette, "col-span-2")}>
            <span title={t("colloscope_semaine_aide")}>{t("colloscope_groupe_s1")}</span>
            <div className="flex flex-wrap items-center gap-2">
              <select value={groupe} onChange={(e) => setGroupe(e.target.value)} className={cn(champ("groupe"), "w-24")}>
                {groupes.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              {deduite && (
                <span className="min-w-0 flex-1 text-xs tabular-nums text-muted-foreground" title={t("colloscope_rotation")}>
                  {deduite.rotation.join(" · ")}
                  {" — "}
                  {deduite.ligne === null ? t("colloscope_ligne_neuve") : t("colloscope_ligne", { n: classe.lignes[deduite.ligne].rang })}
                </span>
              )}
            </div>
          </label>

          <label className={etiquette}>
            <span>{t("champ_jour")}</span>
            <select
              value={creneau.jour ?? ""}
              onChange={(e) => corriger({ jour: e.target.value ? Number(e.target.value) : null })}
              className={champ("jour")}
            >
              <option value="">{t("colloscope_a_def")}</option>
              {JOURS.map((j, k) => (
                <option key={j} value={k + 1}>
                  {t(j)}
                </option>
              ))}
            </select>
          </label>
          <label className={etiquette}>
            <span>{t("champ_heure")}</span>
            <input type="time" value={creneau.debut ?? ""} onChange={(e) => corriger({ debut: e.target.value || null })} className={champ("debut")} />
          </label>

          <label className={cn(etiquette, "col-span-2")}>
            <span>{t("champ_salle")}</span>
            <input value={creneau.salle ?? ""} onChange={(e) => corriger({ salle: e.target.value || null })} maxLength={60} className={champ("salle")} />
          </label>

          {erreur && <p className="col-span-2 text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours || !classe || !deduite || !creneau.matiereId}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("ajouter")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}
