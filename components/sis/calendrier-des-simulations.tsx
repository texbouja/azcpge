"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { useApercuDuTemps } from "@/components/sis/apercu-du-temps";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { jourDecale } from "@/lib/sis/recurrence";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

/**
 * **Le calendrier des simulations** (chantier 0.33) — l'onglet *Simulation*
 * du Colloscope : un niveau à la fois ; les *Créneaux des enseignants*, une
 * carte par professeur ; le *Programme*, semaine par semaine, qui passe
 * chaque créneau. Le programme est dû le samedi 14 h de la semaine d'avant ;
 * il reste modifiable ensuite (Sadik, 9 oct.).
 */
interface Creneau {
  id: string;
  jour: number;
  debut: string;
  salle: string | null;
}

interface Carte {
  ligneId: string;
  enseignantId: string;
  enseignant: string;
  matiereId: string;
  matiere: string;
  creneaux: Creneau[];
}

interface Eleve {
  id: string;
  nom: string;
  classe: string;
  simulations: Compte;
}

/** Passées (rapport remis) et à venir (programmées) ; une absence ne compte pas (Sadik, 26 oct.). */
interface Compte {
  passees: number;
  aVenir: number;
}

interface Etat {
  aujourdhui: string;
  /** L'heure murale du centre, `AAAA-MM-JJ HH:MM:SS`. */
  maintenant: string;
  niveaux: string[];
  niveau: string | null;
  semaine: string;
  echeance: string;
  cartes: Carte[];
  programme: Array<{ creneauId: string; eleveId: string; tenue: boolean; remis: boolean }>;
  eleves: Eleve[];
  /** Élève → matière → simulations, jusqu'à la semaine en cours comprise (0.33.2). */
  parMatiere: Record<string, Record<string, Compte>>;
  peutEcrire: boolean;
  choix: { matieres: Array<{ id: string; nom: string }>; enseignants: Array<{ id: string; nom: string; matieres: string[] }> } | null;
}

/** « 2P · 3A » : deux passées, trois à venir ; une moitié nulle ne s'écrit pas. */
const paire = (c: Compte) => [c.passees && `${c.passees}P`, c.aVenir && `${c.aVenir}A`].filter(Boolean).join(" · ") || "0";

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const jjmm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;
const champ = "rounded-md border border-border bg-background px-2 py-1 text-sm";

export function CalendrierDesSimulations() {
  const t = useTranslations("sis");
  const { envoyer, fenetre } = useApercuDuTemps();
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const [etat, setEtat] = useState<Etat | null>(null);
  // `?niveau=…&semaine=…` : la tâche du programme vise ce niveau, cette semaine.
  // Dans l'adresse aussi : précédent et suivant les rouvrent (0.11.1).
  const [niveau, setNiveau] = useEtatDeLEcran("niveau");
  const [semaine, setSemaine] = useEtatDeLEcran("semaine");
  const [ongletLu, setOnglet] = useEtatDeLEcran("programme", "creneaux");
  const onglet = ongletLu === "eleves" ? "eleves" : "creneaux";
  const [editee, setEditee] = useState<Carte | "nouvelle" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const q = new URLSearchParams();
    if (niveau) q.set("niveau", niveau);
    if (semaine) q.set("semaine", semaine);
    const r = await apiFetch(`/api/sis/simulations?${q}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur("indisponible");
    const e = (await r.json()) as Etat;
    setEtat(e);
    setErreur(null);
  }, [niveau, semaine]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const jourCourt = (jour: number) => t(JOURS[jour - 1]).slice(0, 3);
  const leCreneau = (c: Creneau) => `${jourCourt(c.jour)} ${c.debut}${c.salle ? ` · ${c.salle}` : ""}`;

  const affecter = async (creneauId: string, eleveId: string): Promise<boolean> => {
    if (!etat?.niveau) return false;
    setEnCours(creneauId);
    setErreur(null);
    // L'aperçu dit ce que l'élève a déjà à cette heure ; la direction confirme (0.03.3).
    const r = await envoyer("/api/sis/simulations/programme", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ niveau: etat.niveau, semaine: etat.semaine, creneauId, eleveId: eleveId || null }),
    }).catch(() => null);
    setEnCours(null);
    if (r === null) {
      await charger();
      return false;
    }
    if (!r?.ok) setErreur(((await r?.json().catch(() => ({}))) as { error?: string })?.error ?? "indisponible");
    await charger();
    return !!r?.ok;
  };

  if (!etat) {
    return erreur ? (
      <p role="alert" className="text-sm text-destructive">{t("erreur_indisponible")}</p>
    ) : (
      <div className="flex justify-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!etat.niveau) return <p className="text-sm text-muted-foreground">{t("simulations_sans_niveau")}</p>;

  // Le programme de la semaine : chaque créneau, dans l'ordre de la semaine.
  const creneaux = etat.cartes
    .flatMap((c) => c.creneaux.map((x) => ({ ...x, carte: c })))
    .sort((a, b) => a.jour - b.jour || a.debut.localeCompare(b.debut) || a.carte.enseignant.localeCompare(b.carte.enseignant, "fr"));
  const affectes = new Map(etat.programme.map((p) => [p.creneauId, p]));
  const complet = creneaux.length > 0 && creneaux.every((c) => affectes.has(c.id));
  const enRetard = !complet && etat.maintenant.slice(0, 16) >= etat.echeance && etat.semaine > etat.aujourdhui;

  return (
    <div className="space-y-6">
      <ConfirmDialog {...confirmation} />
      {fenetre}
      <div className="flex flex-wrap items-center gap-1.5">
        {etat.niveaux.map((n) => (
          <button
            key={n}
            onClick={() => {
              setNiveau(n);
              setEditee(null);
            }}
            className={cn("rounded-md border px-2.5 py-1 text-xs", n === etat.niveau ? "border-primary text-primary" : "border-border hover:bg-muted")}
          >
            {n}
          </button>
        ))}
      </div>

      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t.has(`simulations_erreur_${erreur}`) ? t(`simulations_erreur_${erreur}`) : t("erreur_indisponible")}
        </p>
      )}

      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">{t("simulations_creneaux")}</h3>
          {etat.peutEcrire && etat.choix && editee === null && (
            <button type="button" onClick={() => setEditee("nouvelle")} className="ms-auto inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
              <Plus className="h-3.5 w-3.5" />
              {t("simulations_ajouter_enseignant")}
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {editee === "nouvelle" && etat.choix && (
            <EditeurDeCarte niveau={etat.niveau} choix={etat.choix} jourCourt={jourCourt} onFerme={(relire) => (setEditee(null), relire && void charger())} />
          )}
          {etat.cartes.map((c) =>
            editee !== "nouvelle" && editee?.ligneId === c.ligneId && etat.choix ? (
              <EditeurDeCarte key={c.ligneId} niveau={etat.niveau!} carte={c} choix={etat.choix} jourCourt={jourCourt} onFerme={(relire) => (setEditee(null), relire && void charger())} />
            ) : (
              <article key={c.ligneId} className="rounded-md border border-border p-3">
                <header className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.enseignant}</p>
                    <p className="text-xs text-muted-foreground">{c.matiere}</p>
                  </div>
                  {etat.peutEcrire && etat.choix && (
                    <button type="button" onClick={() => setEditee(c)} title={t("simulations_modifier")} aria-label={t("simulations_modifier")} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </header>
                <ul className="mt-2 space-y-0.5 text-sm tabular-nums">
                  {c.creneaux.map((x) => (
                    <li key={x.id}>{leCreneau(x)}</li>
                  ))}
                </ul>
              </article>
            )
          )}
        </div>
        {etat.cartes.length === 0 && editee === null && <p className="text-sm text-muted-foreground">{t("simulations_sans_carte")}</p>}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">{t("simulations_programme")}</h3>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setSemaine(jourDecale(etat.semaine, -7))} title={t("semaine_precedente")} aria-label={t("semaine_precedente")} className="rounded-md border border-border p-1 hover:bg-muted">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[7.5rem] text-center text-sm tabular-nums">
              {jjmm(etat.semaine)} → {jjmm(jourDecale(etat.semaine, 5))}
            </span>
            <button type="button" onClick={() => setSemaine(jourDecale(etat.semaine, 7))} title={t("semaine_suivante")} aria-label={t("semaine_suivante")} className="rounded-md border border-border p-1 hover:bg-muted">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <span
            title={t("simulations_echeance_titre")}
            className={cn("rounded px-1.5 py-0.5 text-xs tabular-nums", complet ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : enRetard ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}
          >
            {t(complet ? "simulations_complet" : "simulations_echeance", { quand: `${t("jour_samedi").slice(0, 3)} ${jjmm(etat.echeance)} ${etat.echeance.slice(11, 16)}` })}
          </span>
        </div>
        <div className="flex gap-1">
          {(["creneaux", "eleves"] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOnglet(o)}
              className={cn("rounded-md px-2.5 py-1 text-xs", onglet === o ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted")}
            >
              {t(`simulations_par_${o === "creneaux" ? "creneau" : "eleve"}`)}
            </button>
          ))}
        </div>
        {onglet === "eleves" ? (
          <ProgrammeParEleve
            etat={etat}
            creneaux={creneaux}
            enCours={enCours}
            jourCourt={jourCourt}
            onAffecter={affecter}
            onRetirer={(creneauId, eleve) =>
              void demander({ title: t("simulations_supprimer"), message: t("simulations_supprimer_confirmer", { eleve }), confirmText: t("simulations_supprimer"), variant: "destructive" }).then((oui) => {
                if (oui) void affecter(creneauId, "");
              })
            }
          />
        ) : creneaux.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("simulations_sans_creneau")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {creneaux.map((c) => {
              const a = affectes.get(c.id);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                  <span className="w-28 flex-none tabular-nums">
                    {jourCourt(c.jour)} {jjmm(jourDecale(etat.semaine, c.jour - 1))} {c.debut}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {c.carte.matiere} · {c.carte.enseignant}
                    {c.salle ? ` · ${c.salle}` : ""}
                  </span>
                  {etat.peutEcrire ? (
                    <span className="flex items-center gap-1.5">
                      {enCours === c.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                      <ChampEleve
                        eleves={etat.eleves}
                        eleveId={a?.eleveId ?? null}
                        disabled={!!a?.tenue || enCours === c.id}
                        title={a?.tenue ? t("simulations_tenue") : undefined}
                        onValide={(id) => void affecter(c.id, id)}
                      />
                      {/* Supprimer la programmation : le créneau se libère, la séance part avec. */}
                      <button
                        type="button"
                        onClick={() => {
                          const eleve = etat.eleves.find((e) => e.id === a?.eleveId)?.nom ?? "";
                          void demander({ title: t("simulations_supprimer"), message: t("simulations_supprimer_confirmer", { eleve }), confirmText: t("simulations_supprimer"), variant: "destructive" }).then((oui) => { if (oui) void affecter(c.id, ""); });
                        }}
                        disabled={!a || a.tenue || enCours === c.id}
                        title={a?.tenue ? t("simulations_tenue") : t("simulations_supprimer")}
                        aria-label={t("simulations_supprimer")}
                        className="flex-none rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive disabled:invisible"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{etat.eleves.find((e) => e.id === a?.eleveId)?.nom ?? "—"}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

type CreneauDuProgramme = Creneau & { carte: Carte };

/**
 * **Le programme par élève** (0.33.2) : les élèves par classe ; sur chaque
 * ligne, ses simulations par matière jusqu'à la semaine en cours, et ses
 * créneaux de la semaine regardée — un sélecteur tant que la simulation est
 * à venir, son créneau figé une fois qu'elle a eu lieu.
 */
function ProgrammeParEleve({
  etat,
  creneaux,
  enCours,
  jourCourt,
  onAffecter,
  onRetirer,
}: {
  etat: Etat;
  creneaux: CreneauDuProgramme[];
  enCours: string | null;
  jourCourt: (jour: number) => string;
  onAffecter: (creneauId: string, eleveId: string) => Promise<boolean>;
  onRetirer: (creneauId: string, eleve: string) => void;
}) {
  const t = useTranslations("sis");
  const [nom, setNom] = useEtatDeLEcran("nom");
  const q = plie(nom.trim());
  const eleves = etat.eleves.filter((e) => !q || plie(e.nom).includes(q));
  const classes = [...new Set(eleves.map((e) => e.classe))];
  const parCreneau = new Map(etat.programme.map((p) => [p.creneauId, p]));
  const libelle = (c: CreneauDuProgramme) => `${jourCourt(c.jour)} ${c.debut} · ${c.carte.matiere} · ${c.carte.enseignant}`;
  // A eu lieu : son rapport est remis (Sadik, 26 oct.). L'appel fait, elle ne change plus non plus.
  const remise = (c: CreneauDuProgramme) => !!parCreneau.get(c.id)?.remis;
  const tenue = (c: CreneauDuProgramme) => !!parCreneau.get(c.id)?.tenue;
  const commencee = (c: CreneauDuProgramme) => `${jourDecale(etat.semaine, c.jour - 1)} ${c.debut}` <= etat.maintenant.slice(0, 16);
  const libres = creneaux.filter((c) => !parCreneau.has(c.id) && !commencee(c));

  const changer = async (eleve: Eleve, ancien: string | null, nouveau: string) => {
    if (!nouveau) {
      if (ancien) onRetirer(ancien, eleve.nom);
      return;
    }
    // Le nouveau d'abord, avec son aperçu : annulé, l'ancien reste.
    if ((await onAffecter(nouveau, eleve.id)) && ancien) await onAffecter(ancien, "");
  };

  const selecteur = (eleve: Eleve, actuel: CreneauDuProgramme | null) => (
    <select
      key={actuel?.id ?? "nouveau"}
      value={actuel?.id ?? ""}
      disabled={!etat.peutEcrire || !!enCours || (!!actuel && tenue(actuel))}
      title={actuel && tenue(actuel) ? t("simulations_tenue") : undefined}
      onChange={(e) => void changer(eleve, actuel?.id ?? null, e.target.value)}
      aria-label={t("simulations_creneau_de", { eleve: eleve.nom })}
      className={cn(champ, "w-full text-xs sm:w-72", !actuel && "text-muted-foreground")}
    >
      <option value="">{t("simulations_personne")}</option>
      {[...(actuel ? [actuel] : []), ...libres].map((c) => (
        <option key={c.id} value={c.id}>
          {libelle(c)}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-3">
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          placeholder={t("colloscope_chercher_eleve")}
          aria-label={t("colloscope_chercher_eleve")}
          className="w-full rounded-md border border-border bg-background py-1 pl-7 pr-2 text-xs"
        />
      </div>
      {eleves.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("filtre_sans_reponse")}</p>
      ) : (
        classes.map((k) => (
          <section key={k}>
            <h4 className="mb-1 text-xs font-semibold">{k}</h4>
            <ul className="divide-y divide-border rounded-md border border-border">
              {eleves
                .filter((e) => e.classe === k)
                .map((e) => {
                  const siennes = creneaux.filter((c) => parCreneau.get(c.id)?.eleveId === e.id);
                  const comptes = Object.entries(etat.parMatiere[e.id] ?? {}).sort((a, b) => a[0].localeCompare(b[0], "fr"));
                  return (
                    <li key={e.id} className="grid gap-x-3 gap-y-1 px-3 py-2 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
                      <span className="min-w-0">
                        <span className="font-medium">{e.nom}</span>
                        {comptes.map(([m, c]) => (
                          <span key={m} className="ms-2 inline-block rounded bg-muted px-1.5 text-xs tabular-nums text-muted-foreground" title={t("simulations_paire_aide")}>
                            {m} {paire(c)}
                          </span>
                        ))}
                      </span>
                      <span className="flex flex-col gap-1">
                        {siennes.map((c) =>
                          remise(c) ? (
                            <span key={c.id} className="text-xs tabular-nums text-muted-foreground" title={t("simulations_remise")}>
                              {libelle(c)}
                            </span>
                          ) : (
                            selecteur(e, c)
                          )
                        )}
                        {siennes.length === 0 && selecteur(e, null)}
                      </span>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

/** Sans accents ni casse : « eleve » trouve « Élève ». */
const plie = (texte: string) => texte.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");

/**
 * **L'élève d'un créneau, par complétion** (0.03.5) : la frappe propose,
 * une proposition se retient, et c'est la **validation** — Entrée ou ✓ —
 * qui écrit, après l'aperçu de ce que l'élève a déjà à cette heure. Échap
 * rend l'élève affecté.
 */
function ChampEleve({
  eleves,
  eleveId,
  disabled,
  title,
  onValide,
}: {
  eleves: Eleve[];
  eleveId: string | null;
  disabled: boolean;
  title?: string;
  onValide: (eleveId: string) => void;
}) {
  const t = useTranslations("sis");
  const liste = useId();
  const affecte = eleves.find((e) => e.id === eleveId) ?? null;
  const [saisie, setSaisie] = useState(affecte?.nom ?? "");
  const [retenu, setRetenu] = useState<Eleve | null>(affecte);
  const [ouverte, setOuverte] = useState(false);
  const [active, setActive] = useState(0);
  // La liste par classe du chevron, dessinée ici : la liste native s'ouvrait hors de l'écran.
  const [parcourir, setParcourir] = useState(false);
  const champEntier = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!parcourir) return;
    const dehors = (ev: MouseEvent) => {
      if (!champEntier.current?.contains(ev.target as Node)) setParcourir(false);
    };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [parcourir]);

  // L'affectation relue (écrite, refusée, ou changée ailleurs) refait le champ.
  useEffect(() => {
    setSaisie(affecte?.nom ?? "");
    setRetenu(affecte);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eleveId]);

  const q = plie(saisie.trim());
  const proposees = ouverte && q && retenu?.nom !== saisie ? eleves.filter((e) => plie(e.nom).includes(q)).slice(0, 8) : [];
  const aValider = !!retenu && retenu.nom === saisie && retenu.id !== eleveId;

  const retenir = (e: Eleve) => {
    setRetenu(e);
    setSaisie(e.nom);
    setOuverte(false);
    setParcourir(false);
  };
  const rendre = () => {
    setSaisie(affecte?.nom ?? "");
    setRetenu(affecte);
    setOuverte(false);
  };

  const clavier = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && proposees.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % proposees.length);
    } else if (e.key === "ArrowUp" && proposees.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + proposees.length) % proposees.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (proposees.length) retenir(proposees[Math.min(active, proposees.length - 1)]);
      else if (aValider && retenu) onValide(retenu.id);
    } else if (e.key === "Escape") {
      setParcourir(false);
      rendre();
    }
  };

  return (
    <span ref={champEntier} className="relative flex items-center gap-1">
      <input
        type="text"
        autoComplete="off"
        role="combobox"
        aria-label={t("simulations_eleve")}
        aria-expanded={proposees.length > 0}
        aria-controls={liste}
        aria-activedescendant={proposees.length ? `${liste}-${active}` : undefined}
        value={saisie}
        disabled={disabled}
        title={title}
        placeholder={t("simulations_eleve")}
        onChange={(e) => {
          setSaisie(e.target.value);
          setOuverte(true);
          setActive(0);
        }}
        onFocus={() => setOuverte(true)}
        onBlur={() => setOuverte(false)}
        onKeyDown={clavier}
        className={cn(champ, "w-48 max-w-full pe-7 sm:w-56", aValider && "border-primary")}
      />
      {/* La liste d'avant, par classe : un élève choisi se valide comme un élève tapé. */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setParcourir((o) => !o)}
        title={t("simulations_liste")}
        aria-label={t("simulations_liste")}
        aria-expanded={parcourir}
        className="absolute inset-y-0 end-8 flex w-7 items-center justify-center text-muted-foreground disabled:opacity-40"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
      {parcourir && (
        // Du début du champ au chevron : la liste s'ouvre vers la gauche sans sortir de l'écran.
        <ul role="listbox" aria-label={t("simulations_liste")} className="absolute start-0 end-8 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg">
          {[...new Set(eleves.map((x) => x.classe))].map((k) => (
            <li key={k} role="presentation">
              <p className="px-3 pt-1.5 pb-0.5 text-xs font-semibold text-muted-foreground">{k}</p>
              <ul role="group" aria-label={k}>
                {eleves
                  .filter((x) => x.classe === k)
                  .map((x) => (
                    <li
                      key={x.id}
                      role="option"
                      aria-selected={x.id === retenu?.id}
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        retenir(x);
                      }}
                      className={cn("cursor-pointer px-3 py-1.5 text-sm hover:bg-muted", x.id === retenu?.id && "bg-muted")}
                    >
                      {x.nom} ({paire(x.simulations)})
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => retenu && onValide(retenu.id)}
        disabled={!aValider || disabled}
        title={t("simulations_valider")}
        aria-label={t("simulations_valider")}
        className="flex-none rounded p-1.5 text-primary hover:bg-muted disabled:invisible"
      >
        <Check className="h-4 w-4" />
      </button>
      {proposees.length > 0 && (
        <ul id={liste} role="listbox" className="absolute start-0 top-full z-20 mt-1 max-h-56 w-64 max-w-[80vw] overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg">
          {proposees.map((e, i) => (
            <li
              key={e.id}
              id={`${liste}-${i}`}
              role="option"
              aria-selected={i === active}
              // Avant la perte du focus : sans cela, le clic arriverait sur une liste déjà fermée.
              onMouseDown={(ev) => {
                ev.preventDefault();
                retenir(e);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-baseline gap-2 px-3 py-1.5 text-sm", i === active && "bg-muted")}
            >
              <span className="min-w-0 flex-1 truncate">{e.nom}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {e.classe} · {paire(e.simulations)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

function EditeurDeCarte({
  niveau,
  carte,
  choix,
  jourCourt,
  onFerme,
}: {
  niveau: string;
  carte?: Carte;
  choix: NonNullable<Etat["choix"]>;
  jourCourt: (jour: number) => string;
  onFerme: (relire: boolean) => void;
}) {
  const t = useTranslations("sis");
  const [matiereId, setMatiereId] = useState(carte?.matiereId ?? choix.matieres[0]?.id ?? "");
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const [enseignantId, setEnseignantId] = useState(carte?.enseignantId ?? "");
  const [creneaux, setCreneaux] = useState<Array<{ id: string | null; jour: number; debut: string; salle: string }>>(
    carte?.creneaux.map((c) => ({ id: c.id, jour: c.jour, debut: c.debut, salle: c.salle ?? "" })) ?? [{ id: null, jour: 1, debut: "14:00", salle: "" }]
  );
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const enseignants = choix.enseignants.filter((e) => e.matieres.includes(matiereId));

  const envoyer = async () => {
    setEnCours(true);
    setEchec(null);
    const r = await apiFetch("/api/sis/simulations/cartes", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ niveau, ligneId: carte?.ligneId ?? null, enseignantId, matiereId, creneaux: creneaux.map((c) => ({ ...c, salle: c.salle || null })) }),
    }).catch(() => null);
    setEnCours(false);
    if (!r?.ok) return setEchec(((await r?.json().catch(() => ({}))) as { error?: string })?.error ?? "indisponible");
    onFerme(true);
  };

  const retirer = async () => {
    if (!carte || !(await demander({ title: t("simulations_retirer_carte"), message: t("simulations_retirer_confirmer", { nom: carte.enseignant }), confirmText: t("retirer"), variant: "destructive" }))) return;
    setEnCours(true);
    const r = await apiFetch(`/api/sis/simulations/cartes?niveau=${encodeURIComponent(niveau)}&ligne=${encodeURIComponent(carte.ligneId)}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setEnCours(false);
    if (!r?.ok) return setEchec("indisponible");
    onFerme(true);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void envoyer();
      }}
      className="space-y-2 rounded-md border border-primary/60 p-3"
    >
      <ConfirmDialog {...confirmation} />
      <select value={matiereId} onChange={(e) => (setMatiereId(e.target.value), setEnseignantId(""))} aria-label={t("simulations_matiere")} className={cn(champ, "w-full")}>
        {choix.matieres.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nom}
          </option>
        ))}
      </select>
      <select value={enseignantId} onChange={(e) => setEnseignantId(e.target.value)} required aria-label={t("simulations_enseignant")} className={cn(champ, "w-full")}>
        <option value="">{t("simulations_enseignant")}</option>
        {enseignants.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nom}
          </option>
        ))}
      </select>
      <ul className="space-y-1">
        {creneaux.map((c, i) => (
          <li key={c.id ?? `n${i}`} className="flex items-center gap-1">
            <select value={c.jour} onChange={(e) => setCreneaux((v) => v.map((x, j) => (j === i ? { ...x, jour: Number(e.target.value) } : x)))} aria-label={t("simulations_jour")} className={cn(champ, "w-20")}>
              {[1, 2, 3, 4, 5, 6].map((j) => (
                <option key={j} value={j}>
                  {jourCourt(j)}
                </option>
              ))}
            </select>
            <input type="time" value={c.debut} required onChange={(e) => setCreneaux((v) => v.map((x, j) => (j === i ? { ...x, debut: e.target.value } : x)))} aria-label={t("simulations_heure")} className={cn(champ, "w-24")} />
            <input value={c.salle} maxLength={40} onChange={(e) => setCreneaux((v) => v.map((x, j) => (j === i ? { ...x, salle: e.target.value } : x)))} placeholder={t("simulations_salle")} aria-label={t("simulations_salle")} className={cn(champ, "min-w-0 flex-1")} />
            <button type="button" onClick={() => setCreneaux((v) => v.filter((_, j) => j !== i))} aria-label={t("retirer")} title={t("retirer")} className="rounded p-1 text-muted-foreground hover:bg-muted">
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setCreneaux((v) => [...v, { id: null, jour: 1, debut: "14:00", salle: "" }])} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
        <Plus className="h-3.5 w-3.5" />
        {t("simulations_ajouter_creneau")}
      </button>
      {echec && <p role="alert" className="text-xs text-destructive">{t.has(`simulations_erreur_${echec}`) ? t(`simulations_erreur_${echec}`) : t("erreur_indisponible")}</p>}
      <div className="flex items-center gap-2 pt-1">
        {carte && (
          <button type="button" onClick={() => void retirer()} disabled={enCours} title={t("simulations_retirer_carte")} aria-label={t("simulations_retirer_carte")} className="rounded p-1.5 text-destructive hover:bg-muted disabled:opacity-50">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        <button type="button" onClick={() => onFerme(false)} className="ms-auto rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted">
          {t("annuler")}
        </button>
        <button type="submit" disabled={enCours || !enseignantId || creneaux.length === 0} className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs text-primary-foreground disabled:opacity-50">
          {enCours && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("enregistrer")}
        </button>
      </div>
    </form>
  );
}
