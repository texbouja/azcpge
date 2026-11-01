"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { ecrireLaRecurrence, jourDecale, lireLaRecurrence, type JourRrule } from "@/lib/sis/recurrence";
import { lundiDe } from "@/lib/sis/colles-dates";
import { NATURE_DU_TIPE } from "@/lib/sis/natures";
import { useNaturesDuTemps } from "@/hooks/use-natures-du-temps";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";
import { useApercuDuTemps } from "@/components/sis/apercu-du-temps";

/**
 * **La saisie d'une règle — c'est par ici que le temps arrive.**
 *
 * Une règle dit ce qui se répète : « physique, MPSI1, mardi 8 h – 10 h, toutes
 * les semaines jusqu'au 12 juin ». Le serveur en tire les trente séances que
 * l'appel, l'agenda du téléphone et le bulletin iront chercher.
 *
 * **La récurrence ne se saisit pas en RFC 5545.** Personne ne tape
 * `FREQ=WEEKLY;BYDAY=TU;UNTIL=20270612` dans un formulaire de scolarité : on
 * choisit un jour et une date de fin, et la règle s'écrit toute seule. La
 * forme brute reste celle des calendriers, parce que c'est vers eux que ces
 * séances partiront.
 */
const JOURS: Array<{ code: JourRrule; cle: string }> = [
  { code: "MO", cle: "jour_lundi" },
  { code: "TU", cle: "jour_mardi" },
  { code: "WE", cle: "jour_mercredi" },
  { code: "TH", cle: "jour_jeudi" },
  { code: "FR", cle: "jour_vendredi" },
  { code: "SA", cle: "jour_samedi" },
  { code: "SU", cle: "jour_dimanche" },
];

export interface RegleExistante {
  id: string;
  annee: string;
  classeId: string;
  groupeId: string | null;
  type: string;
  matiereId: string | null;
  salle: string | null;
  debutLe: string;
  heureDebut: string;
  heureFin: string;
  rrule: string;
  exdates: string | null;
  /** Elle pose aussi pendant les périodes spéciales (0.03.2). */
  periodesSpeciales?: boolean;
  /** Qui tient une préparation à la place du professeur de la matière (0.03.6). */
  intervenantId?: string | null;
}

/**
 * Ce que la fenêtre rend quand elle a posé quelque chose : de quoi le défaire.
 * La règle retirée porte son corps, pour qu'on puisse la reposer telle quelle.
 */
export interface GesteDeRegle {
  quoi: "pose" | "retrait" | "correction";
  id: string | null;
  corps: Record<string, unknown>;
  /** Une correction : la règle d'avant, que *Annuler* repose. */
  avant?: Record<string, unknown>;
}

/** Le corps d'une règle existante, tel que la route le reprend : *Annuler* une correction le repose. */
function corpsDeLaRegle(r: RegleExistante): Record<string, unknown> {
  return {
    annee: r.annee,
    classeId: r.classeId,
    matiereId: r.matiereId ?? "",
    type: r.type,
    groupeId: r.groupeId ?? "",
    salle: r.salle ?? "",
    debutLe: r.debutLe,
    heureDebut: r.heureDebut,
    heureFin: r.heureFin,
    rrule: r.rrule,
    exdates: r.exdates ?? "",
    periodesSpeciales: r.periodesSpeciales ?? false,
    intervenantId: r.intervenantId ?? "",
  };
}

export interface ModaleRegleProps {
  classeId: string;
  annee: string;
  regle?: RegleExistante | null;
  /** Le jour de la séance cliquée : la période se propose sur sa semaine. */
  jourVu?: string | null;
  /**
   * **Une règle neuve, remplie** (0.03.9) : le créneau qu'une colle vient de
   * laisser — son jour, ses heures, sa période.
   */
  modele?: { jour: JourRrule; heureDebut: string; heureFin: string; debutLe: string; jusquAu: string } | null;
  onFerme: () => void;
  onPosee: (geste?: GesteDeRegle) => void;
}

export function ModaleRegle({ classeId, annee, regle = null, jourVu = null, modele = null, onFerme, onPosee }: ModaleRegleProps) {
  const t = useTranslations("sis");
  // Les *Types* que la direction propose (0.03.10), et ceux qui admettent un intervenant.
  const { natures, comportements, libelle: libelleDeLaNature } = useNaturesDuTemps();
  const [matieres, setMatieres] = useState<Array<{ id: string; nom: string }>>([]);
  const [matiereId, setMatiereId] = useState(regle?.matiereId ?? "");
  const [type, setType] = useState(regle?.type ?? "cours");
  const [groupeId, setGroupeId] = useState(regle?.groupeId ?? "");
  const [salle, setSalle] = useState(regle?.salle ?? "");
  const [intervenantId, setIntervenantId] = useState(regle?.intervenantId ?? "");
  const [enseignants, setEnseignants] = useState<Array<{ id: string; nom: string }>>([]);
  const [debutLe, setDebutLe] = useState(regle?.debutLe ?? modele?.debutLe ?? "");
  const [heureDebut, setHeureDebut] = useState(regle?.heureDebut ?? modele?.heureDebut ?? "08:00");
  const [heureFin, setHeureFin] = useState(regle?.heureFin ?? modele?.heureFin ?? "10:00");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  const lue = useMemo(() => {
    if (!regle) return null;
    try {
      return lireLaRecurrence(regle.rrule);
    } catch {
      // Une règle que la lecture refuse s'ouvre quand même : on la corrige en
      // la réécrivant, ce qui est précisément ce qu'on vient faire ici.
      return null;
    }
  }, [regle]);

  const [jour, setJour] = useState<JourRrule>(lue?.jour ?? modele?.jour ?? "MO");
  const [jusquAu, setJusquAu] = useState(lue?.jusquAu ?? modele?.jusquAu ?? "");
  /**
   * **Pour une période seulement** (24 oct.) — le « cet événement seulement »
   * des calendriers : les séances de la période bougent, le reste de l'année
   * garde la règle. Proposée sur la semaine de la séance cliquée.
   */
  const [seulement, setSeulement] = useState(false);
  /** **Les périodes spéciales également** (0.03.2) : d'ordinaire, rien pendant les vacances, concentrations, concours blancs. */
  const [speciales, setSpeciales] = useState(regle?.periodesSpeciales ?? false);
  const { envoyer: envoyerAvecApercu, fenetre: fenetreDApercu } = useApercuDuTemps();
  const semaine = jourVu ? lundiDe(jourVu) : "";
  const [periodeDu, setPeriodeDu] = useState(semaine);
  const [periodeAu, setPeriodeAu] = useState(semaine ? jourDecale(semaine, 6) : "");

  useEffect(() => {
    (async () => {
      const r = await apiFetch("/api/sis/matieres", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;
      const c = (await r.json()) as { matieres: Array<{ id: string; nom: string }> };
      setMatieres(c.matieres ?? []);
    })();
    // Qui peut tenir une préparation à la place du professeur de la matière (0.03.6).
    (async () => {
      const r = await apiFetch("/api/sis/personnes?portee=enseignants", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
      if (!r?.ok) return;
      const c = (await r.json()) as { personnes?: Array<{ id: string; nom: string; prenom: string }> };
      setEnseignants((c.personnes ?? []).map((p) => ({ id: p.id, nom: `${p.nom} ${p.prenom}` })).sort((a, b) => a.nom.localeCompare(b.nom, "fr")));
    })();
  }, []);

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

    try {
      const aPoser = {
        annee,
        classeId,
        matiereId: type === NATURE_DU_TIPE ? "" : matiereId,
        type,
        groupeId: type === NATURE_DU_TIPE ? undefined : groupeId || undefined,
        salle: salle || undefined,
        intervenantId: comportements.intervenant.has(type) ? intervenantId : undefined,
        debutLe,
        heureDebut,
        heureFin,
        rrule: ecrireLaRecurrence(jour, jusquAu),
        exdates: regle?.exdates ?? undefined,
        periodesSpeciales: speciales,
        ...(regle && seulement ? { periode: { du: periodeDu, au: periodeAu } } : {}),
      };

      /**
       * **Un seul geste, refus compris.** La première version retirait puis
       * reposait : quand la pose était refusée — un créneau impossible, une
       * récurrence incomprise — le retrait avait déjà eu lieu et **la règle
       * était perdue**. Le serveur vérifie désormais tout avant d'écrire, et
       * un refus laisse la règle exactement où elle était.
       */
      // L'aperçu d'abord : ce qui se retire ou se chevauche se confirme (0.03.2).
      const r = await envoyerAvecApercu(regle ? `/api/sis/regles/${regle.id}` : "/api/sis/regles", {
        method: regle ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(aPoser),
      });
      if (!r) return;

      if (r.ok) {
        const { id } = (await r.json()) as { id: string };
        // Une période ne se défait pas d'un geste de la barre : elle n'entre pas dans l'histoire.
        // Une correction se défait en reposant la règle d'avant, non en la retirant.
        onPosee(
          regle && seulement
            ? undefined
            : regle
              ? { quoi: "correction", id, corps: aPoser, avant: corpsDeLaRegle(regle) }
              : { quoi: "pose", id, corps: aPoser }
        );
        return;
      }

      const corps = (await r.json().catch(() => ({}))) as { error?: string; champs?: string[] };
      setErreur(corps.error ?? "indisponible");
      setChampsFautifs(corps.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const supprimer = async () => {
    if (!regle) return;
    setEnCours(true);

    try {
      // **Pour une période seulement** (24 oct.) : seuls ses jours s'en vont.
      const adresse = seulement
        ? `/api/sis/regles?id=${regle.id}&du=${encodeURIComponent(periodeDu)}&au=${encodeURIComponent(periodeAu)}`
        : `/api/sis/regles?id=${regle.id}`;
      const r = await envoyerAvecApercu(adresse, { method: "DELETE", headers: getActiveAccountSlotHeaders() }, { toujours: true });
      if (!r) return;

      if (r.ok && seulement) {
        onPosee();
        return;
      }

      if (r.ok) {
        // Défaire un retrait, c'est reposer la règle : son corps voyage avec
        // le geste, parce que la base n'a pas de mémoire des morts.
        onPosee({
          quoi: "retrait",
          id: null,
          corps: {
            annee: regle.annee,
            classeId: regle.classeId,
            matiereId: regle.matiereId,
            type: regle.type,
            groupeId: regle.groupeId ?? undefined,
            salle: regle.salle ?? undefined,
            debutLe: regle.debutLe,
            heureDebut: regle.heureDebut,
            heureFin: regle.heureFin,
            rrule: regle.rrule,
            exdates: regle.exdates ?? undefined,
          },
        });
      } else setErreur("indisponible");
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
          <h2 className="text-base font-semibold">{regle ? t("regle_corriger") : t("regle_poser")}</h2>
        </header>

        <div className="space-y-3 px-4 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Le TIPE n'a pas de matière : tous ses encadrants y sont (0.90). */}
            {type !== NATURE_DU_TIPE && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_matiere")}</span>
              <select value={matiereId} onChange={(e) => setMatiereId(e.target.value)} className={champ("matiereId")}>
                <option value="">{t("champ_matiere_aucune")}</option>
                {matieres.map((m) => (
                  <option key={m.id} value={m.id}>{m.nom}</option>
                ))}
              </select>
            </label>
            )}

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_type_seance")}</span>
              <select value={type} onChange={(e) => setType(e.target.value)} className={champ("type")}>
                {/* La liste vit dans la table des natures (0.03.10), une seule
                    fois ; celle que la règle porte reste, même retirée depuis. */}
                {(natures ?? []).filter((n) => n.regle || n.id === regle?.type).map((n) => (
                  <option key={n.id} value={n.id}>{libelleDeLaNature(n.id)}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_jour")}</span>
              <select value={jour} onChange={(e) => setJour(e.target.value as JourRrule)} className={champ("rrule")}>
                {JOURS.map((j) => (
                  <option key={j.code} value={j.code}>{t(j.cle)}</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_heure_debut")}</span>
              <input type="time" value={heureDebut} onChange={(e) => setHeureDebut(e.target.value)} className={champ("heureDebut")} />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_heure_fin")}</span>
              <input type="time" value={heureFin} onChange={(e) => setHeureFin(e.target.value)} className={champ("heureFin")} />
            </label>
          </div>

          {!(regle && seulement) && (
            <label className="flex items-center gap-2 text-sm" title={t("regle_periodes_speciales_aide")}>
              <input type="checkbox" checked={speciales} onChange={(e) => setSpeciales(e.target.checked)} />
              {t("regle_periodes_speciales")}
            </label>
          )}

          {regle && (
            <label className="flex items-center gap-2 text-sm" title={t("regle_periode_aide")}>
              <input type="checkbox" checked={seulement} onChange={(e) => setSeulement(e.target.checked)} />
              {t("regle_periode")}
            </label>
          )}

          {regle && seulement ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_du")}</span>
              <input type="date" value={periodeDu} onChange={(e) => setPeriodeDu(e.target.value)} required className={champ("periode")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_au")}</span>
              <input type="date" value={periodeAu} onChange={(e) => setPeriodeAu(e.target.value)} required className={champ("periode")} />
            </label>
          </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_premiere_seance")}</span>
              <input type="date" value={debutLe} onChange={(e) => setDebutLe(e.target.value)} className={champ("debutLe")} />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_jusquau")}</span>
              <input type="date" value={jusquAu} onChange={(e) => setJusquAu(e.target.value)} className={champ("rrule")} />
            </label>
          </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {type !== NATURE_DU_TIPE && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_groupe")}</span>
              <select value={groupeId} onChange={(e) => setGroupeId(e.target.value)} className={champ("groupeId")}>
                <option value="">{t("groupe_classe_entiere")}</option>
                {["G1", "G2"].map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
            )}

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_salle")}</span>
              <input value={salle} onChange={(e) => setSalle(e.target.value)} className={champ("salle")} />
            </label>

            {comportements.intervenant.has(type) && (
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs text-muted-foreground">{t("champ_intervenant")}</span>
                <select value={intervenantId} onChange={(e) => setIntervenantId(e.target.value)} title={t("champ_intervenant_aide")} className={champ("intervenantId")}>
                  <option value="">{t("intervenant_du_cours")}</option>
                  {enseignants.map((p) => (
                    <option key={p.id} value={p.id}>{p.nom}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {!seulement && <p className="text-xs text-muted-foreground">{t("regle_aide")}</p>}

          {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
        </div>

        <footer className="flex items-center gap-2 border-t border-border px-4 py-3">
          {regle && (
            <button
              type="button"
              onClick={supprimer}
              disabled={enCours}
              className="rounded-md px-3 py-2 text-sm text-destructive hover:bg-muted disabled:opacity-60"
            >
              {t(seulement ? "regle_retirer_periode" : "regle_retirer")}
            </button>
          )}
          <button type="button" onClick={onFerme} className="ms-auto rounded-md px-3 py-2 text-sm hover:bg-muted">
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
