"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { proposerDAnnuler } from "@/lib/annulable";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { descendEnSeances, NATURE_DE_L_ACTIVITE, NATURE_DU_RATTRAPAGE, NATURE_DU_TIPE, SORTES_D_ECHEANCE } from "@/lib/sis/natures";
import { useNaturesDuTemps } from "@/hooks/use-natures-du-temps";
import { useApercuDuTemps } from "@/components/sis/apercu-du-temps";
import { Superposition } from "@/components/sis/superposition";

/**
 * **La saisie d'une période de l'année.**
 *
 * Une période a une durée et pas de récurrence : un trimestre, des vacances,
 * un concours blanc sur trois jours. Elle naît **planifiée** — une période qui
 * descendrait en naissant retirerait à la scolarité le temps de se relire.
 */

export interface PeriodeExistante {
  id: string;
  annee: string;
  libelle: string;
  type: string;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  etat: string;
  classeIds?: string[];
  /** La matière de l'événement, connue dès la programmation. */
  matiereId?: string | null;
  /** Un rattrapage de colle : ses groupes, son colleur (0.22). La salle : la sienne, ou celle de la période (0.03.10). */
  groupes?: string[];
  /** Les élèves nommés d'un rattrapage, hors de leur groupe (0.22.16). */
  eleves?: string[];
  /** Un événement d'activité (0.20.10) : son activité. */
  activite?: { id: string; nom: string } | null;
  colleurId?: string | null;
  salle?: string | null;
  /** Une échéance TIPE : du concours ou du centre (0.90). */
  sorte?: string | null;
  /** Ce que l'élève y fait, en Markdown (0.90). */
  description?: string | null;
  /** Faux : « Ne pas remplacer » (0.03.2). */
  remplace?: boolean;
}

export interface ModalePeriodeProps {
  periode?: PeriodeExistante | null;
  onFerme: () => void;
  onPosee: () => void;
  /** Le geste défait (*Annuler*, 0.03.10) : l'écran relit. */
  onDefait?: () => void;
}

export function ModalePeriode({ periode = null, onFerme, onPosee, onDefait }: ModalePeriodeProps) {
  const t = useTranslations("sis");
  // Les *Natures* que la direction propose dans l'Agenda (0.03.10), et ce qu'elles font.
  const { natures, comportements, libelle: libelleDeLaNature } = useNaturesDuTemps();
  const [classes, setClasses] = useState<Array<{ id: string; nom: string; annee: string }>>([]);
  const [libelle, setLibelle] = useState(periode?.libelle ?? "");
  const [type, setType] = useState(periode?.type ?? "vacance");
  const [debutLe, setDebutLe] = useState(periode?.debutLe ?? "");
  const [finLe, setFinLe] = useState(periode?.finLe ?? "");
  const [heureDebut, setHeureDebut] = useState(periode?.heureDebut ?? "08:00");
  const [heureFin, setHeureFin] = useState(periode?.heureFin ?? "18:00");
  const [choisies, setChoisies] = useState<Set<string>>(new Set(periode?.classeIds ?? []));
  /**
   * **Une activité du LMS, nature de l'Agenda** (0.20.10) : ses classes sont
   * celles de ses membres, ses jours dans sa période.
   */
  const [activites, setActivites] = useState<Array<{ id: string; nom: string; debutLe: string; finLe: string }>>([]);
  const [cohorteId, setCohorteId] = useState(periode?.activite?.id ?? "");
  const dActivite = type === NATURE_DE_L_ACTIVITE;
  const lActivite = activites.find((a) => a.id === cohorteId);
  /**
   * **La matière est une donnée de l'événement**, connue dès qu'on le
   * programme : le planning du centre la donne semaine par semaine. Ce que
   * l'agenda ne sait pas — le poids du devoir, son barème — se décide
   * ailleurs.
   */
  const [matieres, setMatieres] = useState<Array<{ id: string; nom: string }>>([]);
  const [matiereId, setMatiereId] = useState(periode?.matiereId ?? "");
  /**
   * **Le rattrapage de colle vise une classe et ses groupes** (0.22) : les
   * groupes proposés sont ceux que portent les élèves de la classe choisie.
   */
  const colle = type === NATURE_DU_RATTRAPAGE;
  const [groupes, setGroupes] = useState<Set<string>>(new Set(periode?.groupes ?? []));
  // Des élèves nommés, à côté des groupes ou à leur place (0.22.16, lot 2).
  const [eleves, setEleves] = useState<string[]>(periode?.eleves ?? []);
  const [cherche, setCherche] = useState("");
  const [colleurId, setColleurId] = useState(periode?.colleurId ?? "");
  const [salle, setSalle] = useState(periode?.salle ?? "");
  const [choix, setChoix] = useState<{
    groupes: string[];
    eleves: Array<{ id: string; nom: string; groupe: string | null; classe?: string | null }>;
    colleurs: Array<{ id: string; nom: string }>;
  }>({
    groupes: [],
    eleves: [],
    colleurs: [],
  });
  // Ses classes, dans l'ordre : un rattrapage réunit des élèves nommés de plusieurs classes (0.22.16, lot 4).
  const classesDeLaColle = colle ? [...choisies].sort().join(",") : "";
  const uneClasse = colle && choisies.size === 1;
  const tipe = type === NATURE_DU_TIPE;
  const [sorte, setSorte] = useState(periode?.sorte ?? "centre");
  const [description, setDescription] = useState(periode?.description ?? "");
  /**
   * **Ne pas remplacer** (0.03.2) : d'ordinaire, ce qu'une période fait
   * descendre — un DS, un conseil — remplace les séances qu'il chevauche.
   */
  const [nePasRemplacer, setNePasRemplacer] = useState(periode ? periode.remplace === false : false);
  // « Ne pas remplacer » : pour ce qui remplace d'ordinaire (0.03.10).
  const remplacable = comportements.remplacent.has(type);
  /** Elle pose des séances, en s'ajoutant ou en remplaçant : elles ont une salle. */
  const posante = descendEnSeances(type, comportements);
  const { envoyer: envoyerAvecApercu, fenetre: fenetreDApercu } = useApercuDuTemps();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const r = await apiFetch("/api/sis/classes", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;
      const c = (await r.json()) as { classes: Array<{ id: string; nom: string; annee: string }> };
      setClasses(c.classes ?? []);
    })();

    (async () => {
      const r = await apiFetch("/api/sis/periodes/activites", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;
      setActivites(((await r.json()) as { activites: Array<{ id: string; nom: string; debutLe: string; finLe: string }> }).activites ?? []);
    })();

    (async () => {
      const r = await apiFetch("/api/sis/matieres", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;
      const m = (await r.json()) as { matieres: Array<{ id: string; nom: string }> };
      setMatieres(m.matieres ?? []);
    })();
  }, []);

  useEffect(() => {
    if (!colle) return;
    let vivant = true;
    (async () => {
      const r = await apiFetch(`/api/sis/periodes/choix-colle?classeIds=${encodeURIComponent(classesDeLaColle)}`, {
        headers: getActiveAccountSlotHeaders(),
      });
      if (!r.ok || !vivant) return;
      const lu = (await r.json()) as typeof choix;
      setChoix(lu);
      // Une classe décochée emporte ses élèves nommés.
      setEleves((avant) => avant.filter((id) => lu.eleves.some((e) => e.id === id)));
    })();
    return () => {
      vivant = false;
    };
  }, [colle, classesDeLaColle]);

  const champ = (nom: string) =>
    cn(
      "w-full rounded-md border bg-background px-3 py-2 text-sm",
      champsFautifs.includes(nom) ? "border-red-500" : "border-border"
    );

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);

    const corps = {
      libelle,
      type,
      debutLe,
      finLe,
      heureDebut,
      heureFin,
      annee: periode?.annee ?? classes[0]?.annee,
      // Un trimestre encadre tout le centre : ses classes ne se choisissent
      // pas, elles sont toutes.
      classeIds: type === "trimestre" ? classes.map((c) => c.id) : dActivite ? [] : [...choisies],
      ...(dActivite ? { cohorteId } : {}),
      // Vide pour ce qui n'en porte pas : des vacances, un conseil, un
      // concours blanc qui couvre plusieurs matières.
      matiereId: type === "devoir" || colle || dActivite ? matiereId : "",
      ...(colle ? { groupes: uneClasse ? [...groupes] : [], eleves, colleurId, salle } : posante ? { salle } : {}),
      ...(tipe ? { sorte, description } : {}),
      remplace: !(remplacable && nePasRemplacer),
    };

    try {
      const r = await envoyerAvecApercu(periode ? `/api/sis/periodes/${periode.id}` : "/api/sis/periodes", {
        method: periode ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps),
      });
      if (!r) return;

      if (r.ok) {
        // **Un geste qui se défait** (0.03.10) : une période posée se retire, une période
        // corrigée reprend ce qu'elle était — et se réintègre si elle l'était. Le temps suit.
        const posee = periode ? null : ((await r.clone().json().catch(() => ({}))) as { id?: string }).id;
        const avant = periode
          ? {
              libelle: periode.libelle,
              type: periode.type,
              debutLe: periode.debutLe,
              finLe: periode.finLe,
              heureDebut: periode.heureDebut,
              heureFin: periode.heureFin,
              // Sans elles connues, la correction garde celles d'avant : jamais une liste vide.
              ...(periode.classeIds ? { classeIds: periode.classeIds } : {}),
              matiereId: periode.matiereId ?? "",
              ...(periode.activite ? { cohorteId: periode.activite.id } : {}),
              ...(periode.groupes ? { groupes: periode.groupes, eleves: periode.eleves ?? [], colleurId: periode.colleurId ?? "" } : {}),
              salle: periode.salle ?? "",
              ...(periode.sorte ? { sorte: periode.sorte, description: periode.description ?? "" } : {}),
              remplace: periode.remplace !== false,
            }
          : null;
        const entetes = { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() };
        const defaire = async () => {
          if (posee) return (await apiFetch(`/api/sis/periodes/${posee}`, { method: "DELETE", headers: entetes })).ok;
          if (!periode || !avant) return false;
          const remise = await apiFetch(`/api/sis/periodes/${periode.id}`, { method: "PATCH", headers: entetes, body: JSON.stringify(avant) });
          if (!remise.ok) return false;
          if (periode.etat === "integree") return (await apiFetch(`/api/sis/periodes/${periode.id}`, { method: "PUT", headers: entetes, body: JSON.stringify({ integrer: true }) })).ok;
          return true;
        };
        if (posee || avant)
          proposerDAnnuler(
            { fait: t(posee ? "periode_posee" : "periode_corrigee"), annuler: t("annuler"), defait: t("periode_defaite"), echec: t("periode_defaire_echec") },
            defaire,
            onDefait
          );
        onPosee();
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
        className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{periode ? t("periode_corriger") : t("periode_poser")}</h2>
        </header>

        <div className="space-y-3 px-4 py-4">
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_libelle")}</span>
            <input value={libelle} onChange={(e) => setLibelle(e.target.value)} className={champ("libelle")} />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_type_periode")}</span>
            <select
              value={dActivite ? `${NATURE_DE_L_ACTIVITE}:${cohorteId}` : type}
              onChange={(e) => {
                const [nature, activite] = e.target.value.split(":");
                setType(nature);
                setCohorteId(activite ?? "");
              }}
              className={champ(dActivite ? "cohorteId" : "type")}
            >
              {/* Celle que la période porte reste, même si l'Agenda ne la propose plus. */}
              {(natures ?? []).filter((n) => n.id !== NATURE_DE_L_ACTIVITE && (n.periode || n.id === periode?.type)).map((n) => (
                <option key={n.id} value={n.id}>{libelleDeLaNature(n.id, true)}</option>
              ))}
              {(activites.length > 0 || periode?.activite) && (
                <optgroup label={t("natures_activites")}>
                  {periode?.activite && !activites.some((a) => a.id === periode.activite?.id) && (
                    <option value={`${NATURE_DE_L_ACTIVITE}:${periode.activite.id}`}>{periode.activite.nom}</option>
                  )}
                  {activites.map((a) => (
                    <option key={a.id} value={`${NATURE_DE_L_ACTIVITE}:${a.id}`}>{a.nom}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>

          {tipe && (
            <fieldset className="space-y-1">
              <legend className="text-xs text-muted-foreground">{t("champ_sorte")}</legend>
              <div className="flex gap-3">
                {SORTES_D_ECHEANCE.map((s) => (
                  <label key={s} className="inline-flex items-center gap-1.5 text-sm">
                    <input type="radio" name="sorte" checked={sorte === s} onChange={() => setSorte(s)} />
                    {t(`sorte_${s}`)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_du")}</span>
              <input type="date" value={debutLe} min={dActivite ? lActivite?.debutLe : undefined} max={dActivite ? lActivite?.finLe : undefined} onChange={(e) => setDebutLe(e.target.value)} className={champ("debutLe")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_au")}</span>
              <input type="date" value={finLe} min={dActivite ? lActivite?.debutLe : undefined} max={dActivite ? lActivite?.finLe : undefined} onChange={(e) => setFinLe(e.target.value)} className={champ("finLe")} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t(tipe ? "champ_ouverture" : "champ_heure_debut")}</span>
              <input type="time" value={heureDebut} onChange={(e) => setHeureDebut(e.target.value)} className={champ("heureDebut")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t(tipe ? "champ_cloture" : "champ_heure_fin")}</span>
              <input type="time" value={heureFin} onChange={(e) => setHeureFin(e.target.value)} className={champ("heureFin")} />
            </label>
          </div>

          {/* **Un trimestre vaut pour toutes les classes** : le demander
              serait proposer un choix qui n'en est pas un. */}
          {(type === "devoir" || colle || dActivite) && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_matiere")}</span>
              <select
                value={matiereId}
                onChange={(e) => setMatiereId(e.target.value)}
                required={type === "devoir"}
                className={champ("matiereId")}
              >
                <option value="">{t("champ_matiere_aucune")}</option>
                {matieres.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom}
                  </option>
                ))}
              </select>
            </label>
          )}

          {colle ? (
            <>
              <fieldset className="space-y-1">
                <legend className={cn("text-xs", champsFautifs.includes("classeIds") ? "text-red-500" : "text-muted-foreground")}>{t("champ_classes_concernees")}</legend>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {classes.map((c) => (
                    <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={choisies.has(c.id)}
                        onChange={() => {
                          const apres = new Set(choisies);
                          if (apres.has(c.id)) apres.delete(c.id);
                          else apres.add(c.id);
                          setChoisies(apres);
                          // Les groupes G n'ont de sens que dans une classe seule.
                          setGroupes(new Set());
                        }}
                      />
                      {c.nom}
                    </label>
                  ))}
                </div>
              </fieldset>

              {uneClasse && (
              <fieldset className="space-y-1">
                <legend className={cn("text-xs", champsFautifs.includes("groupes") ? "text-red-500" : "text-muted-foreground")}>
                  {t("champ_groupes_colle")}
                </legend>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {choix.groupes.map((g) => (
                    <label key={g} className="inline-flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={groupes.has(g)}
                        onChange={() =>
                          setGroupes((avant) => {
                            const apres = new Set(avant);
                            if (apres.has(g)) apres.delete(g);
                            else apres.add(g);
                            return apres;
                          })
                        }
                      />
                      {g}
                    </label>
                  ))}
                </div>
              </fieldset>
              )}

              <ElevesNommes
                eleves={choix.eleves}
                choisis={eleves}
                onChoisis={setEleves}
                cherche={cherche}
                onCherche={setCherche}
                fautif={champsFautifs.includes("eleves")}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_colleur")}</span>
                  <select value={colleurId} onChange={(e) => setColleurId(e.target.value)} className={champ("colleurId")}>
                    <option value="">—</option>
                    {choix.colleurs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_salle")}</span>
                  <input value={salle} onChange={(e) => setSalle(e.target.value)} className={champ("salle")} />
                </label>
              </div>
            </>
          ) : dActivite ? null : type === "trimestre" ? (
            <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {t("trimestre_encadre")}
            </p>
          ) : (
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">{t("champ_classes_concernees")}</legend>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {classes.map((c) => (
                <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={choisies.has(c.id)}
                    onChange={() =>
                      setChoisies((avant) => {
                        const apres = new Set(avant);
                        if (apres.has(c.id)) apres.delete(c.id);
                        else apres.add(c.id);
                        return apres;
                      })
                    }
                  />
                  {c.nom}
                </label>
              ))}
            </div>
          </fieldset>
          )}

          {tipe && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground" title={t("champ_description_aide")}>
                {t("champ_description")}
              </span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                maxLength={4000}
                className={cn(champ("description"), "font-mono text-xs")}
              />
            </label>
          )}

          {/* La salle de ses séances (0.03.10) : pour ce qui pose ou remplace ; vide, ignorée. Le rattrapage a la sienne. */}
          {posante && !colle && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_salle")}</span>
              <input value={salle} onChange={(e) => setSalle(e.target.value)} maxLength={60} className={champ("salle")} />
            </label>
          )}

          {remplacable && (
            <label className="flex items-center gap-2 text-sm" title={t("periode_ne_pas_remplacer_aide")}>
              <input type="checkbox" checked={nePasRemplacer} onChange={(e) => setNePasRemplacer(e.target.checked)} />
              {t("periode_ne_pas_remplacer")}
            </label>
          )}

          {periode?.etat === "integree" && (
            <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {t("periode_corriger_avertit")}
            </p>
          )}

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
      {fenetreDApercu}
    </Superposition>
  );
}

const sansAccent = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");

/**
 * **Les élèves nommés d'un rattrapage** (0.22.16, lot 2) — un élève seul,
 * hors de son groupe : ceux de la classe, cherchés par leur nom, leur groupe
 * en regard.
 */
function ElevesNommes({
  eleves,
  choisis,
  onChoisis,
  cherche,
  onCherche,
  fautif,
}: {
  eleves: Array<{ id: string; nom: string; groupe: string | null; classe?: string | null }>;
  choisis: string[];
  onChoisis: (ids: string[]) => void;
  cherche: string;
  onCherche: (texte: string) => void;
  fautif: boolean;
}) {
  const t = useTranslations("sis");
  const parId = new Map(eleves.map((e) => [e.id, e]));
  const q = sansAccent(cherche.trim());
  const proposes = q ? eleves.filter((e) => !choisis.includes(e.id) && sansAccent(e.nom).includes(q)).slice(0, 8) : [];

  return (
    <fieldset className="space-y-1.5">
      <legend className={cn("text-xs", fautif ? "text-red-500" : "text-muted-foreground")}>{t("champ_eleves_nommes")}</legend>
      {choisis.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {choisis.map((id) => {
            const e = parId.get(id);
            return (
              <span key={id} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 py-0.5 pl-2.5 pr-1 text-sm">
                {e?.nom ?? id}
                {(e?.classe || e?.groupe) && <span className="text-xs text-muted-foreground">{[e.classe, e.groupe].filter(Boolean).join(" ")}</span>}
                <button
                  type="button"
                  title={t("eleve_retirer")}
                  aria-label={t("eleve_retirer")}
                  onClick={() => onChoisis(choisis.filter((c) => c !== id))}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            );
          })}
        </div>
      )}
      <input
        type="search"
        value={cherche}
        onChange={(e) => onCherche(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (proposes[0]) {
              onChoisis([...choisis, proposes[0].id]);
              onCherche("");
            }
          }
        }}
        placeholder={t("eleves_nommes_chercher")}
        disabled={eleves.length === 0}
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
      />
      {proposes.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {proposes.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => {
                  onChoisis([...choisis, e.id]);
                  onCherche("");
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-start text-sm hover:bg-muted"
              >
                <span>{e.nom}</span>
                {(e.classe || e.groupe) && <span className="text-xs text-muted-foreground">{[e.classe, e.groupe].filter(Boolean).join(" ")}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
