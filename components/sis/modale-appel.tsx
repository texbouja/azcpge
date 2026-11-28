"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, ChevronDown, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";

/**
 * **La feuille d'appel — une fenêtre, plus un écran.**
 *
 * L'appel n'est pas ce que le centre regarde : ce qu'il regarde, c'est
 * l'absence — ce qu'elle devient, qui en décide, sous quel délai. L'appel est
 * le geste qui la produit, et un geste se fait dans une fenêtre : on l'ouvre,
 * on valide ou on annule, elle se referme et l'écran reprend.
 *
 * **On ne note que les absents.**
 *
 * Présent est l'état courant et ne se saisit pas : trente cases à cocher pour
 * trois absents, ce serait vingt-sept gestes inutiles et autant d'occasions de
 * se tromper.
 *
 * **Et rien ne part avant la validation.** Une coche qu'on pose puis qu'on
 * retire ne doit pas laisser de trace : la feuille se tient ici, elle part
 * d'un seul geste. Ce geste est aussi ce qui date l'appel — la seule chose qui
 * distingue « tous présents » de « personne n'a fait l'appel ».
 *
 * **Une séance, ou plusieurs** (règle 33). Un DS en vise une par classe, et la
 * scolarité qui le surveille les relève toutes. Chaque classe a alors **sa
 * section, pliable et nommée** : quatre-vingt-dix noms d'affilée ne se
 * relèvent pas, et le surveillant tient une salle à la fois.
 *
 * **Une épreuve d'activité, une seule liste** (15 nov. 2026) : une séance de
 * concentration pose une séance par classe de ses membres, mais le groupe
 * tient une salle. Ses séances sœurs se lisent avec elle, et ses élèves
 * forment une liste, leur classe en regard ; chacun s'enregistre sur la
 * séance de sa classe.
 */
interface Eleve {
  id: string;
  nom: string;
  prenom: string;
  absent: boolean;
}

interface Feuille {
  seance: {
    id: string;
    classe: string | null;
    matiere: string | null;
    groupe: string | null;
    debut: string;
    fin: string;
    appelFait: boolean;
    /** Une épreuve d'activité (15 nov. 2026) : son activité, et les séances de ses autres classes. */
    activite?: { id: string; nom: string } | null;
    soeurs?: string[];
  };
  eleves: Eleve[];
  /** Des inscrits sans groupe déclaré : aucune feuille ne les porte. */
  sansGroupe?: number;
  peutEcrire: boolean;
  /** La feuille d'une séance TIPE : l'id de son encadrant, ou `sans` (0.90). */
  feuille?: string;
  /** Une séance TIPE sans feuille demandée : celles que la personne tient. */
  tipe?: { feuilles: Array<{ id: string }> };
}

/** La clé d'une feuille : sa séance, et l'encadrant pour le TIPE. */
const cleDe = (f: Feuille) => (f.feuille ? `${f.seance.id}|${f.feuille}` : f.seance.id);
const adresseDe = (f: Pick<Feuille, "feuille"> & { seance: { id: string } }) =>
  `/api/sis/appel/${f.seance.id}${f.feuille ? `?feuille=${encodeURIComponent(f.feuille)}` : ""}`;

export interface ModaleAppelProps {
  /** Une séance, ou plusieurs — un DS en vise une par classe. */
  seanceIds: string[];
  /** Ce qui s'écrit en tête quand il y en a plusieurs : le nom du devoir. */
  titre?: string;
  onFerme: () => void;
  /** Appelée après une validation réussie — l'écran derrière se recharge. */
  onValide: () => void;
}

export function ModaleAppel({ seanceIds, titre, onFerme, onValide }: ModaleAppelProps) {
  const t = useTranslations("sis");
  const [feuilles, setFeuilles] = useState<Feuille[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  /** L'état des feuilles vit ici, et nulle part ailleurs, jusqu'à validation. */
  const [absents, setAbsents] = useState<Record<string, Set<string>>>({});
  const [ouvertes, setOuvertes] = useState<Set<string>>(new Set());
  const [enCours, setEnCours] = useState(false);
  const [valide, setValide] = useState(false);
  const [nonEnregistrees, setNonEnregistrees] = useState<string[]>([]);

  const cle = seanceIds.join(",");

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const lire = async (adresse: string) => {
        const r = await apiFetch(adresse, { headers: getActiveAccountSlotHeaders() });
        return r.ok ? ((await r.json()) as Feuille) : null;
      };
      const demandees = cle.split(",");
      const lues = await Promise.all(demandees.map((id) => lire(`/api/sis/appel/${id}`)));
      // Les séances sœurs d'une épreuve d'activité : ses autres classes.
      const soeurs = [...new Set(lues.flatMap((f) => f?.seance.soeurs ?? []))].filter((id) => !demandees.includes(id));
      const reponses = [...lues, ...(await Promise.all(soeurs.map((id) => lire(`/api/sis/appel/${id}`))))];
      // **Une séance TIPE a une feuille par encadrant** (0.90) : chacune se lit à part.
      const deployees = await Promise.all(
        reponses.map(async (f) =>
          f?.tipe ? Promise.all(f.tipe.feuilles.map((x) => lire(adresseDe({ seance: f.seance, feuille: x.id })))) : [f]
        )
      );

      const tenues = deployees.flat().filter((f): f is Feuille => f !== null);

      // Aucune feuille lisible : c'est la même réponse que pour une séance
      // inventée — elle ne dit rien de ce qui existe.
      if (tenues.length === 0) {
        setErreur("sans_acces");
        return;
      }

      tenues.sort((a, b) => (a.seance.classe ?? "").localeCompare(b.seance.classe ?? ""));

      setFeuilles(tenues);
      setAbsents(
        Object.fromEntries(
          tenues.map((f) => [cleDe(f), new Set(f.eleves.filter((e) => e.absent).map((e) => e.id))])
        )
      );
      // Une seule classe : rien à plier. Plusieurs : la première s'ouvre, les
      // autres attendent — on surveille une salle à la fois.
      setOuvertes(new Set(tenues.slice(0, 1).map(cleDe)));
    } catch {
      setErreur("indisponible");
    }
  }, [cle]);

  useEffect(() => {
    charger();
  }, [charger]);

  const basculer = (seanceId: string, eleveId: string) =>
    setAbsents((avant) => {
      const apres = new Set(avant[seanceId] ?? []);
      if (apres.has(eleveId)) apres.delete(eleveId);
      else apres.add(eleveId);
      setValide(false);
      return { ...avant, [seanceId]: apres };
    });

  const plier = (seanceId: string) =>
    setOuvertes((avant) => {
      const apres = new Set(avant);
      if (apres.has(seanceId)) apres.delete(seanceId);
      else apres.add(seanceId);
      return apres;
    });

  const total = useMemo(
    () => Object.values(absents).reduce((n, s) => n + s.size, 0),
    [absents]
  );

  const valider = async () => {
    if (!feuilles) return;

    setEnCours(true);
    setErreur(null);

    try {
      // **Une requête par séance, et l'échec de l'une n'annule pas les
      // autres.** Un appel est un geste par salle : avoir relevé MP1 reste
      // vrai même si MP2 n'a pas pu s'écrire.
      const manquees: string[] = [];
      /** Des absents dont la copie porte déjà une note (un 0 importé, souvent) : l'appel ne l'a pas effacée. */
      const contredites: Array<{ f: (typeof feuilles)[number]; eleves: Array<{ eleve: string; valeur: number | null; rendu: boolean }> }> = [];
      const envoyer = (f: (typeof feuilles)[number], ecraserLesNotes = false) =>
        apiFetch(adresseDe(f), {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ absents: [...(absents[cleDe(f)] ?? [])], ...(ecraserLesNotes ? { ecraserLesNotes } : {}) }),
        }).catch(() => null);
      for (const f of feuilles) {
        if (!f.peutEcrire) continue;

        const r = await envoyer(f);

        if (!r?.ok) manquees.push(f.seance.classe ?? "—");
        else {
          const c = ((await r.json().catch(() => ({}))) as { contredites?: Array<{ eleve: string; valeur: number | null; rendu: boolean }> }).contredites ?? [];
          if (c.length) contredites.push({ f, eleves: c });
        }
      }
      // **La note d'un absent s'efface sur confirmation** (28 nov.) — jamais sur une épreuve rendue,
      // dont la correction porte un motif : celle-là se corrige dans *Saisie*.
      const effacables = contredites.filter((c) => c.eleves.some((e) => !e.rendu));
      const rendues = contredites.flatMap((c) => c.eleves.filter((e) => e.rendu));
      if (effacables.length) {
        const liste = effacables.flatMap((c) => c.eleves.filter((e) => !e.rendu).map((e) => `${e.eleve} (${e.valeur ?? "—"})`)).join(", ");
        if (window.confirm(t("appel_notes_a_effacer", { liste }))) {
          for (const c of effacables) if (!(await envoyer(c.f, true))?.ok) manquees.push(c.f.seance.classe ?? "—");
        }
      }
      if (rendues.length) window.alert(t("appel_notes_rendues", { liste: rendues.map((e) => `${e.eleve} (${e.valeur ?? "—"})`).join(", ") }));
      // Les classes qui n'ont pas pu s'écrire se nomment : valider de nouveau les reprend.
      if (manquees.length) {
        setNonEnregistrees(manquees);
        setErreur("indisponible");
        return;
      }
      setNonEnregistrees([]);

      setValide(true);
      await charger();
      onValide();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cadre = (contenu: React.ReactNode) => (
    <Superposition>
      <div className="w-full max-w-lg max-h-full flex flex-col rounded-lg border border-border bg-background shadow-lg">
        {contenu}
      </div>
    </Superposition>
  );

  if (erreur === "sans_acces") {
    return cadre(
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <p className="text-sm text-muted-foreground">{t("appel_vide")}</p>
        <button onClick={onFerme} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
          {t("fermer")}
        </button>
      </div>
    );
  }

  if (!feuilles) {
    return cadre(
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const premiere = feuilles[0].seance;
  const plusieurs = feuilles.length > 1;
  // Toutes de la même activité : une liste, non une section par classe.
  const fusion = plusieurs && !!premiere.activite && feuilles.every((f) => f.seance.activite?.id === premiere.activite?.id);
  const lesElevesDuGroupe = fusion
    ? feuilles
        .flatMap((f) => f.eleves.map((e) => ({ e, f })))
        .sort((x, y) => `${x.e.nom} ${x.e.prenom}`.localeCompare(`${y.e.nom} ${y.e.prenom}`, "fr"))
    : [];
  const peutEcrire = feuilles.some((f) => f.peutEcrire);
  const dejaFait = feuilles.every((f) => f.seance.appelFait);

  return cadre(
    <>
      <header className="border-b border-border px-4 py-3">
        <button
          onClick={onFerme}
          title={t("fermer")}
          aria-label={t("fermer")}
          className="float-end rounded-md p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="text-base font-semibold">
          {fusion
            ? `${premiere.activite?.nom} — ${premiere.matiere ?? "—"}`
            : plusieurs
              ? (titre ?? premiere.matiere ?? "—")
              : `${premiere.classe} — ${premiere.matiere ?? "—"}`}
          {!plusieurs && premiere.groupe && (
            <span className="ms-2 text-sm font-normal text-muted-foreground">{premiere.groupe}</span>
          )}
        </h2>

        <p className="text-sm text-muted-foreground tabular-nums">
          {premiere.debut.slice(0, 10)} · {premiere.debut.slice(11, 16)}–{premiere.fin.slice(11, 16)}
          {!plusieurs && !!feuilles[0].sansGroupe && (
            <span className="ms-2 text-destructive" title={t("appel_sans_groupe_aide")}>
              {t("appel_sans_groupe", { nombre: feuilles[0].sansGroupe })}
            </span>
          )}
        </p>
      </header>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-3 space-y-2">
        {fusion && (
          <ul className="space-y-1">
            {lesElevesDuGroupe.map(({ e, f }) => {
              const estAbsent = (absents[cleDe(f)] ?? new Set<string>()).has(e.id);
              return (
                <li key={`${cleDe(f)}:${e.id}`}>
                  <button
                    type="button"
                    disabled={!f.peutEcrire}
                    onClick={() => basculer(cleDe(f), e.id)}
                    aria-pressed={estAbsent}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-start transition-colors",
                      "disabled:opacity-60",
                      estAbsent ? "border-destructive/50 bg-destructive/10 text-foreground" : "border-border hover:bg-muted"
                    )}
                  >
                    <span className="min-w-0">
                      <span className="font-medium">{`${e.prenom} ${e.nom}`}</span>
                      <span className="ms-2 text-xs text-muted-foreground">{f.seance.classe}</span>
                    </span>
                    <span className={cn("text-xs", estAbsent ? "text-destructive font-medium" : "text-muted-foreground")}>
                      {estAbsent ? t("absent") : t("present")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {!fusion && feuilles.map((f) => {
          const ouverte = !plusieurs || ouvertes.has(cleDe(f));
          const sesAbsents = absents[cleDe(f)] ?? new Set<string>();

          return (
            <section key={cleDe(f)}>
              {/* **La classe se nomme, et sa section se plie.** Un DS en vise
                  plusieurs, et le surveillant tient une salle à la fois. */}
              {plusieurs && (
                <button
                  type="button"
                  onClick={() => plier(cleDe(f))}
                  aria-expanded={ouverte}
                  className="w-full flex items-center gap-2 rounded-md px-2 py-2 text-start hover:bg-muted"
                >
                  <ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform", !ouverte && "-rotate-90")} />
                  <span className="font-medium">{f.seance.classe}</span>
                  {(f.seance.groupe || f.feuille === "sans") && (
                    <span className="text-xs text-muted-foreground">{f.seance.groupe ?? t("tipe_sans_encadrant")}</span>
                  )}
                  {!!f.sansGroupe && (
                    <span className="text-xs text-destructive" title={t("appel_sans_groupe_aide")}>
                      {t("appel_sans_groupe", { nombre: f.sansGroupe })}
                    </span>
                  )}

                  <span className="ms-auto text-xs tabular-nums text-muted-foreground">
                    {sesAbsents.size > 0
                      ? t("compte_absents", { nombre: sesAbsents.size })
                      : `${f.eleves.length}`}
                  </span>
                </button>
              )}

              {ouverte && (
                <ul className={cn("space-y-1", plusieurs && "mt-1")}>
                  {f.eleves.map((e) => {
                    const estAbsent = sesAbsents.has(e.id);

                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          disabled={!f.peutEcrire}
                          onClick={() => basculer(cleDe(f), e.id)}
                          aria-pressed={estAbsent}
                          className={cn(
                            "w-full flex items-center justify-between rounded-md border px-3 py-2.5 text-start transition-colors",
                            "disabled:opacity-60",
                            estAbsent
                              ? "border-destructive/50 bg-destructive/10 text-foreground"
                              : "border-border hover:bg-muted"
                          )}
                        >
                          <span className="font-medium">{`${e.prenom} ${e.nom}`}</span>
                          <span
                            className={cn(
                              "text-xs",
                              estAbsent ? "text-destructive font-medium" : "text-muted-foreground"
                            )}
                          >
                            {estAbsent ? t("absent") : t("present")}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <footer className="border-t border-border px-4 py-3 flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted-foreground me-auto">
          {total === 0 ? t("aucun_absent") : t("compte_absents", { nombre: total })}
          {nonEnregistrees.length > 0 && (
            <span className="ms-2 text-destructive">{t("appel_non_enregistre", { classes: nonEnregistrees.join(", ") })}</span>
          )}
        </span>

        {valide && (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <CheckCircle2 className="w-4 h-4" />
            {t("appel_valide")}
          </span>
        )}

        <button onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
          {t("annuler")}
        </button>

        {peutEcrire && (
          <button
            onClick={valider}
            disabled={enCours}
            title={t("valider_appel_aide")}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {dejaFait ? t("revalider_appel") : t("valider_appel")}
          </button>
        )}
      </footer>

      {erreur && (
        <p role="alert" className="mx-4 mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t("indisponible")}
        </p>
      )}
    </>
  );
}
