"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { adresseProposee, domaineDe } from "@/lib/sis/adresse";
import { STATUTS, seSaisit } from "@/lib/sis/cursus";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/**
 * **Le formulaire d'inscription — il écrit en base, et rien d'autre.**
 *
 * Inscrire n'est pas activer : aucun compte n'est créé ici, et la poussée dans
 * l'annuaire est un second geste (T4.4). Une personne inscrite sans compte est
 * l'état ordinaire avant l'invitation, pas une anomalie à corriger.
 *
 * L'adresse du centre est **proposée** et jamais imposée : deux homonymes
 * existent, et c'est l'écran qui tranche. Le domaine se constate sur le compte
 * qui inscrit — celui qui administre le centre appartient au centre — plutôt
 * que de vivre en dur dans le code.
 */
interface Classe {
  id: string;
  nom: string;
  annee: string;
  /** 1 ou 2 — c'est elle qui dit si le statut de cursus se saisit. */
  anneeDeCycle: number;
}

/** Une matière, et les classes où la personne l'enseigne. */
/**
 * Ce qu'un professeur tient dans une classe, pour une matière : depuis quand,
 * et si la direction lui a ouvert les notes d'avant.
 */
export interface Charge {
  classeId: string;
  /** Le jour de prise de charge. `null` : la route posera la rentrée. */
  depuis: string | null;
  notesAnterieures: boolean;
}

export interface Affectation {
  matiereId: string;
  charges: Charge[];
}

/** Qui tient déjà une paire (matière, classe), cette année. */
export interface Detenteur {
  personneId: string;
  matiereId: string;
  classeId: string;
  qui: string;
}

export interface Attribut {
  id: string;
  libelle: string;
  type: string;
  portee: string;
  valeur: string | null;
}

export interface FormulairePersonneProps {
  /** `null` pour ajouter ; l'identifiant d'une personne pour la corriger. */
  personneId?: string | null;
  /** Le statut posé d'office par la grille qui ouvre (Enseignants). */
  statutImplicite?: string;
  /** La classe posée d'office par la grille qui ouvre. */
  classeImplicite?: string;
  onFerme: () => void;
  onInscrit: () => void;
}

export function FormulairePersonne({
  personneId = null,
  statutImplicite,
  classeImplicite,
  onFerme,
  onInscrit,
}: FormulairePersonneProps) {
  const t = useTranslations("sis");
  const username = useAuthStore((s) => s.username);
  const domaine = useMemo(() => domaineDe(username ?? "") ?? "", [username]);

  const correction = personneId !== null;
  /**
   * **Qui suit une scolarité.** Un candidat et un élève en suivent une ; un
   * membre de l'administration n'en suit aucune, et le lui demander ferait
   * remplir faussement un champ qu'on ne peut pas remplir sensément.
   *
   * **Un enseignant en relève autrement** : il tient à ses classes par ses
   * affectations — plusieurs classes, une matière — et non par une
   * inscription. Elles se montrent, elles ne se saisissent pas ici : les
   * modifier touche à l'emploi du temps, que 0.03 reprend en entier.
   */
  const suitUneScolarite = (s: string) => s !== "enseignant" && s !== "administration";
  const [prenom, setPrenom] = useState("");
  const [attributs, setAttributs] = useState<Attribut[]>([]);
  const [affectations, setAffectations] = useState<Affectation[]>([]);
  /**
   * **Qui tient déjà quoi.** C'est ce qui permet de montrer qu'une classe est
   * prise *avant* de la cocher : sans cela le transfert se découvrirait sur un
   * refus de l'index unique, c'est-à-dire trop tard et sans nom.
   */
  const [detenteurs, setDetenteurs] = useState<Detenteur[]>([]);
  /** Le jour du centre, dit par la route — jamais recalculé ici. */
  const [aujourdhui, setAujourdhui] = useState<string | null>(null);
  const [aConfirmer, setAConfirmer] = useState<string[] | null>(null);
  const [matieresDispo, setMatieresDispo] = useState<Array<{ id: string; nom: string; nomCourt: string }>>([]);
  // **L'adresse du centre se verrouille dès qu'un compte existe** : elle est
  // l'identité de la personne et la clé qui la relie à son compte. Le serveur
  // le refuse de toute façon ; le griser évite de faire saisir en vain.
  const [adresseFigee, setAdresseFigee] = useState(false);
  const [chargement, setChargement] = useState(correction);
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [emailTouche, setEmailTouche] = useState(false);
  const [mailSecondaire, setMailSecondaire] = useState("");
  const [codeInscription, setCodeInscription] = useState("");
  const [statut, setStatut] = useState("candidat");
  const [classeId, setClasseId] = useState("");
  const [statutCursus, setStatutCursus] = useState("");
  const [groupeTp, setGroupeTp] = useState("");

  const [classesDispo, setClassesDispo] = useState<Classe[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const reponse = await apiFetch("/api/sis/classes", { headers: getActiveAccountSlotHeaders() });
        if (!reponse.ok) return;
        const corps = (await reponse.json()) as { classes: Classe[] };
        setClassesDispo(corps.classes ?? []);

        const rm = await apiFetch("/api/sis/matieres", { headers: getActiveAccountSlotHeaders() });
        if (rm.ok) {
          const cm = (await rm.json()) as { matieres: Array<{ id: string; nom: string; nomCourt: string }> };
          setMatieresDispo(cm.matieres ?? []);
        }
      } catch {
        // Sans classes, on inscrit sans classe : c'est un état licite.
      }
    })();
  }, []);

  // Corriger : on ouvre sur ce qui est, pas sur du vide.
  useEffect(() => {
    if (!personneId) return;
    let vivant = true;

    (async () => {
      try {
        const reponse = await apiFetch(`/api/sis/personnes/${personneId}`, {
          headers: getActiveAccountSlotHeaders(),
        });
        if (!reponse.ok || !vivant) return;

        const corps = (await reponse.json()) as {
          personne: { prenom: string; nom: string; email: string; mailSecondaire: string | null; codeInscription?: string | null; statut: string };
          inscription: { classeId: string; statutCursus: string | null; groupeTp: string | null } | null;
          compte: string;
          attributs: Attribut[];
          affectations?: Array<{ matiereId: string; charges: Charge[] }>;
          detenteurs?: Detenteur[];
          aujourdhui?: string;
        };

        setPrenom(corps.personne.prenom);
        setNom(corps.personne.nom);
        setEmail(corps.personne.email);
        // L'adresse ne doit plus suivre les noms : elle est arrêtée.
        setEmailTouche(true);
        setMailSecondaire(corps.personne.mailSecondaire ?? "");
        setCodeInscription(corps.personne.codeInscription ?? "");
        setStatut(corps.personne.statut);
        setClasseId(corps.inscription?.classeId ?? "");
        setStatutCursus(corps.inscription?.statutCursus ?? "");
        setGroupeTp(corps.inscription?.groupeTp ?? "");
        setAttributs(corps.attributs ?? []);
        setAffectations((corps.affectations ?? []).map((a) => ({ matiereId: a.matiereId, charges: a.charges })));
        setDetenteurs(corps.detenteurs ?? []);
        setAujourdhui(corps.aujourdhui ?? null);
        setAdresseFigee(corps.compte !== "absent");
      } catch {
        // La fenêtre s'ouvre quand même : mieux vaut un formulaire vide qu'un
        // écran qui refuse de se montrer.
      } finally {
        if (vivant) setChargement(false);
      }
    })();

    return () => {
      vivant = false;
    };
  }, [personneId]);

  // Ajouter depuis une grille : sa portée pose ce qu'elle sait déjà.
  useEffect(() => {
    if (correction) return;
    if (statutImplicite) setStatut(statutImplicite);
    if (classeImplicite) setClasseId(classeImplicite);
  }, [correction, statutImplicite, classeImplicite]);

  // Tant que personne n'a touché à l'adresse, elle suit les noms saisis.
  useEffect(() => {
    if (emailTouche || !domaine) return;
    setEmail(adresseProposee(prenom, nom, domaine));
  }, [prenom, nom, domaine, emailTouche]);

  const classe = classesDispo.find((c) => c.id === classeId);
  // L'année de cycle vient de la classe : c'est elle qui dit si le statut de
  // cursus se saisit, et elle seule.
  const classeChoisie = classe;

  /** Qui tient cette paire aujourd'hui, si ce n'est pas la personne éditée. */
  const sortantDe = (matiereId: string, classeId: string) =>
    detenteurs.find(
      (d) => d.matiereId === matiereId && d.classeId === classeId && d.personneId !== personneId
    );

  /**
   * Les classes cochées que quelqu'un d'autre tient encore : les valider,
   * c'est les lui retirer. **L'effet large s'annonce avant le geste**, et pas
   * après — d'où la confirmation.
   */
  const reprises = () =>
    affectations.flatMap((a) =>
      a.charges
        .map((c) => ({ charge: c, sortant: sortantDe(a.matiereId, c.classeId) }))
        .filter((x) => x.sortant)
        .map(
          (x) =>
            `${classesDispo.find((c) => c.id === x.charge.classeId)?.nom ?? x.charge.classeId} — ` +
            `${matieresDispo.find((m) => m.id === a.matiereId)?.nom ?? a.matiereId} : ${x.sortant!.qui}`
        )
    );

  const envoyer = async (evenement: React.FormEvent) => {
    evenement.preventDefault();

    // Demandée une fois, puis relâchée : `aConfirmer` non nul dit qu'on
    // revient de la fenêtre et qu'il n'y a plus à demander.
    if (statut === "enseignant" && aConfirmer === null) {
      const liste = reprises();
      if (liste.length > 0) {
        setAConfirmer(liste);
        return;
      }
    }

    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);

    try {
      const reponse = await apiFetch(correction ? `/api/sis/personnes/${personneId}` : "/api/sis/personnes", {
        method: correction ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          email, prenom, nom, mailSecondaire, codeInscription, statut,
          classeId: classeId || undefined,
          annee: classe?.annee,
          statutCursus: statutCursus || undefined,
          groupeTp: groupeTp || undefined,
          // Une valeur vide efface le champ : « pas de téléphone » et
          // « téléphone effacé » ne doivent pas se ressembler en base.
          attributs: Object.fromEntries(attributs.map((a) => [a.id, a.valeur ?? ""])),
        }),
      });

      if (reponse.ok) {
        // **Les affectations sont un second geste**, et il ne part que si le
        // premier a réussi : une fiche à moitié écrite vaut mieux qu'une
        // fiche dont les affectations parlent d'une personne qui n'existe pas.
        if (statut === "enseignant") {
          const cible = correction ? personneId : ((await reponse.json().catch(() => ({}))) as { id?: string }).id;
          const anneeCourante = classesDispo[0]?.annee;

          if (cible && anneeCourante) {
            await apiFetch(`/api/sis/personnes/${cible}/affectations`, {
              method: "PUT",
              headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
              body: JSON.stringify({
                annee: anneeCourante,
                // La base range une ligne par paire (matière, classe) : le
                // corps la dit de même. Le groupement par matière n'existe
                // qu'à l'écran, parce que c'est ainsi qu'un professeur la
                // nomme. Une matière non choisie n'affecte rien.
                affectations: affectations
                  .filter((a) => a.matiereId)
                  .flatMap((a) =>
                    a.charges.map((c) => ({
                      matiereId: a.matiereId,
                      classeId: c.classeId,
                      depuis: c.depuis ?? undefined,
                      notesAnterieures: c.notesAnterieures,
                    }))
                  ),
              }),
            });
          }
        }

        onInscrit();
        return;
      }

      const corps = (await reponse.json().catch(() => ({}))) as { error?: string; champs?: string[] };
      setErreur(corps.error ?? "indisponible");
      setChampsFautifs(corps.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const champ = (nomChamp: string) =>
    cn(
      "w-full rounded-md border bg-background px-3 py-2 text-sm",
      champsFautifs.includes(nomChamp) ? "border-red-500" : "border-border"
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={envoyer}
        className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("inscrire_titre")}</h2>
          <button type="button" onClick={onFerme} aria-label={t("fermer")} className="p-1 rounded hover:bg-muted">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_prenom")}</span>
              <input value={prenom} onChange={(e) => setPrenom(e.target.value)} className={champ("prenom")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_nom")}</span>
              <input value={nom} onChange={(e) => setNom(e.target.value)} className={champ("nom")} />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_email")}</span>
            <input
              value={email}
              disabled={adresseFigee}
              onChange={(e) => { setEmailTouche(true); setEmail(e.target.value); }}
              className={cn(champ("email"), adresseFigee && "opacity-60 cursor-not-allowed")}
            />
            <span className="block text-xs text-muted-foreground">
              {adresseFigee ? t("champ_email_figee") : t("champ_email_aide")}
            </span>
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_mail_secondaire")}</span>
            <input value={mailSecondaire} onChange={(e) => setMailSecondaire(e.target.value)} className={champ("mailSecondaire")} />
            <span className="block text-xs text-muted-foreground">{t("champ_mail_secondaire_aide")}</span>
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_code_inscription")}</span>
            <input value={codeInscription} onChange={(e) => setCodeInscription(e.target.value)} className={champ("codeInscription")} />
          </label>

          {suitUneScolarite(statut) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* **Le statut d'un élève ne se saisit pas** : il se déduit de son
                  inscription — être inscrit est être élève. */}
              <p className="text-xs text-muted-foreground self-end pb-2">
                {classeId ? t("statut_deduit_eleve") : t("statut_deduit_candidat")}
              </p>
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{t("champ_classe")}</span>
                <select value={classeId} onChange={(e) => setClasseId(e.target.value)} className={champ("classeId")}>
                  <option value="">{t("champ_classe_aucune")}</option>
                  {classesDispo.map((c) => (
                    <option key={c.id} value={c.id}>{c.nom} — {c.annee}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {suitUneScolarite(statut) && classeId && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* **Le statut se saisit dès qu'il y a une inscription** (23 sept.
                  2026). Il porte une valeur par défaut — `1/2` en première
                  année, `3/2` en deuxième — que l'on corrige ici : un élève
                  peut intégrer le centre directement en 3/2, 5/2 ou 7/2, et
                  c'est ce champ, non une déduction, qui le dit. */}
              {seSaisit(classeChoisie?.anneeDeCycle) && (
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_statut_eleve")}</span>
                  <select value={statutCursus} onChange={(e) => setStatutCursus(e.target.value)} className={champ("statutCursus")}>
                    <option value="">{t("champ_statut_cursus_aucun")}</option>
                    {STATUTS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <span className="block text-xs text-muted-foreground">{t("champ_statut_eleve_aide")}</span>
                </label>
              )}
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{t("champ_groupe")}</span>
                <select value={groupeTp} onChange={(e) => setGroupeTp(e.target.value)} className={champ("groupeTp")}>
                  <option value="">—</option>
                  {["G1", "G2"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
            </div>
          )}

          {/* **Affecter un professeur** : une matière, les classes où il
              l'enseigne, et autant de fois qu'il enseigne de matières — un
              professeur du centre en a déjà deux. */}
          {statut === "enseignant" && (
            <section className="space-y-3 border-t border-border pt-3">
              <h3 className="text-xs text-muted-foreground">{t("champ_affectations")}</h3>

              {affectations.map((a, index) => (
                <div key={index} className="space-y-2 rounded-md border border-border p-2">
                  <div className="flex items-center gap-2">
                    <select
                      value={a.matiereId}
                      onChange={(e) =>
                        setAffectations((avant) =>
                          avant.map((autre, i) => (i === index ? { ...autre, matiereId: e.target.value } : autre))
                        )
                      }
                      className={cn(champ("matiereId"), "flex-1")}
                    >
                      <option value="">{t("champ_matiere_aucune")}</option>
                      {matieresDispo.map((m) => (
                        <option key={m.id} value={m.id}>{m.nom}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAffectations((avant) => avant.filter((_, i) => i !== index))}
                      className="rounded-md border border-border px-2 py-2 text-xs hover:bg-muted"
                    >
                      {t("retirer")}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {classesDispo.map((c) => {
                      const sortant = a.matiereId ? sortantDe(a.matiereId, c.id) : undefined;

                      return (
                        <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                          <input
                            type="checkbox"
                            checked={a.charges.some((ch) => ch.classeId === c.id)}
                            onChange={() =>
                              setAffectations((avant) =>
                                avant.map((autre, i) =>
                                  i === index
                                    ? {
                                        ...autre,
                                        charges: autre.charges.some((ch) => ch.classeId === c.id)
                                          ? autre.charges.filter((ch) => ch.classeId !== c.id)
                                          : [
                                              ...autre.charges,
                                              {
                                                classeId: c.id,
                                                // Une reprise commence
                                                // aujourd'hui ; une prise
                                                // fraîche laisse la route
                                                // poser la rentrée.
                                                depuis: sortant ? aujourdhui : null,
                                                notesAnterieures: false,
                                              },
                                            ],
                                      }
                                    : autre
                                )
                              )
                            }
                          />
                          {c.nom}
                          {/* **Qui la tient, s'il y a quelqu'un.** La cocher
                              la lui retire : autant que cela se voie avant le
                              geste et non après. */}
                          {sortant && (
                            <span title={t("affectation_deja_tenue")} className="text-xs text-muted-foreground">
                              {sortant.qui}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>

                  {/* La prise de charge et la clause n'apparaissent que sur
                      une reprise : sans sortant, il n'y a ni frontière à
                      tracer ni passé à ouvrir. */}
                  {a.charges
                    .filter((ch) => a.matiereId && sortantDe(a.matiereId, ch.classeId))
                    .map((ch) => (
                      <div
                        key={ch.classeId}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-muted/50 px-2 py-1.5 text-sm"
                      >
                        <span className="font-medium">
                          {classesDispo.find((c) => c.id === ch.classeId)?.nom ?? ch.classeId}
                        </span>

                        <label className="inline-flex items-center gap-1.5">
                          <span className="text-xs text-muted-foreground">{t("champ_depuis")}</span>
                          <input
                            type="date"
                            value={ch.depuis ?? ""}
                            title={t("champ_depuis_aide")}
                            onChange={(e) =>
                              setAffectations((avant) =>
                                avant.map((autre, i) =>
                                  i === index
                                    ? {
                                        ...autre,
                                        charges: autre.charges.map((x) =>
                                          x.classeId === ch.classeId
                                            ? { ...x, depuis: e.target.value || null }
                                            : x
                                        ),
                                      }
                                    : autre
                                )
                              )
                            }
                            className="rounded-md border border-border bg-background px-2 py-1 text-sm"
                          />
                        </label>

                        <label className="inline-flex items-center gap-1.5" title={t("champ_notes_anterieures_aide")}>
                          <input
                            type="checkbox"
                            checked={ch.notesAnterieures}
                            onChange={() =>
                              setAffectations((avant) =>
                                avant.map((autre, i) =>
                                  i === index
                                    ? {
                                        ...autre,
                                        charges: autre.charges.map((x) =>
                                          x.classeId === ch.classeId
                                            ? { ...x, notesAnterieures: !x.notesAnterieures }
                                            : x
                                        ),
                                      }
                                    : autre
                                )
                              )
                            }
                          />
                          <span className="text-xs">{t("champ_notes_anterieures")}</span>
                        </label>
                      </div>
                    ))}
                </div>
              ))}

              <button
                type="button"
                onClick={() => setAffectations((avant) => [...avant, { matiereId: "", charges: [] }])}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
              >
                {t("ajouter_matiere")}
              </button>
            </section>
          )}

          {attributs.length > 0 && (
            <fieldset className="space-y-3 border-t border-border pt-3">
              <legend className="sr-only">{t("champs_metier")}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {attributs.map((a, index) => (
                  <label key={a.id} className="block space-y-1">
                    <span className="text-xs text-muted-foreground">{a.libelle}</span>
                    <input
                      // Un champ déclaré `date` se saisit au calendrier, un
                      // `nombre` au pavé numérique : le type vient de la base,
                      // pas d'une liste écrite ici.
                      type={a.type === "date" ? "date" : a.type === "nombre" ? "number" : "text"}
                      step={a.type === "nombre" ? "0.01" : undefined}
                      value={a.valeur ?? ""}
                      onChange={(e) =>
                        setAttributs((avant) =>
                          avant.map((autre, i) => (i === index ? { ...autre, valeur: e.target.value } : autre))
                        )
                      }
                      className={champ(a.id)}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {chargement && (
            <p className="text-sm text-muted-foreground">{t("chargement")}</p>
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
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("inscrire")}
          </button>
        </footer>
      </form>

      {/* **L'effet large s'annonce.** Valider retire ces classes à ceux qui
          les tiennent ; la fenêtre les nomme, un par ligne. */}
      <ConfirmDialog
        isOpen={aConfirmer !== null}
        onClose={() => setAConfirmer(null)}
        onConfirm={() => {
          // `aConfirmer` reste posé : c'est lui qui dit à `envoyer` qu'on
          // revient de la fenêtre et qu'il n'y a plus à demander.
          void envoyer({ preventDefault: () => {} } as React.FormEvent);
        }}
        title={t("transfert_titre")}
        message={(aConfirmer ?? []).join("\n")}
        confirmText={t("transfert_confirmer")}
      />
    </div>
  );
}
