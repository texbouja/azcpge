"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { adresseProposee, domaineDe } from "@/lib/sis/adresse";
import { PREMIERE_ANNEE, STATUTS_CURSUS, seSaisit } from "@/lib/sis/cursus";
import { cn } from "@/lib/utils";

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
export interface Affectation {
  matiereId: string;
  classeIds: string[];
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
          personne: { prenom: string; nom: string; email: string; mailSecondaire: string | null; statut: string };
          inscription: { classeId: string; statutCursus: string | null; groupeTp: string | null } | null;
          compte: string;
          attributs: Attribut[];
          affectations?: Array<{ matiereId: string; classeIds: string[] }>;
        };

        setPrenom(corps.personne.prenom);
        setNom(corps.personne.nom);
        setEmail(corps.personne.email);
        // L'adresse ne doit plus suivre les noms : elle est arrêtée.
        setEmailTouche(true);
        setMailSecondaire(corps.personne.mailSecondaire ?? "");
        setStatut(corps.personne.statut);
        setClasseId(corps.inscription?.classeId ?? "");
        setStatutCursus(corps.inscription?.statutCursus ?? "");
        setGroupeTp(corps.inscription?.groupeTp ?? "");
        setAttributs(corps.attributs ?? []);
        setAffectations((corps.affectations ?? []).map((a) => ({ matiereId: a.matiereId, classeIds: a.classeIds })));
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

  const envoyer = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);

    try {
      const reponse = await apiFetch(correction ? `/api/sis/personnes/${personneId}` : "/api/sis/personnes", {
        method: correction ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          email, prenom, nom, mailSecondaire, statut,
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
                // Une matière non choisie n'affecte rien : on ne l'envoie pas.
                affectations: affectations.filter((a) => a.matiereId && a.classeIds.length > 0),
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
              {/* **Le statut de cursus ne se saisit qu'en deuxième année.** La
                  première n'en a qu'un, `1/2`, qui se lit de la classe — on ne
                  double pas la première année en prépa.

                  En deuxième, il **doit** se saisir et ne se devine pas : un
                  élève peut intégrer le centre directement en 3/2, 5/2 ou 7/2,
                  et le parcours qui permettrait de déduire n'existe pas. */}
              {seSaisit(classeChoisie?.anneeDeCycle) ? (
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_statut_cursus")}</span>
                  <select value={statutCursus} onChange={(e) => setStatutCursus(e.target.value)} className={champ("statutCursus")}>
                    <option value="">{t("champ_statut_cursus_aucun")}</option>
                    {STATUTS_CURSUS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <span className="block text-xs text-muted-foreground">{t("champ_statut_cursus_aide")}</span>
                </label>
              ) : (
                <p className="text-xs text-muted-foreground self-end pb-2">
                  {t("statut_cursus_premiere", { statut: PREMIERE_ANNEE })}
                </p>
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
                    {classesDispo.map((c) => (
                      <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          checked={a.classeIds.includes(c.id)}
                          onChange={() =>
                            setAffectations((avant) =>
                              avant.map((autre, i) =>
                                i === index
                                  ? {
                                      ...autre,
                                      classeIds: autre.classeIds.includes(c.id)
                                        ? autre.classeIds.filter((x) => x !== c.id)
                                        : [...autre.classeIds, c.id],
                                    }
                                  : autre
                              )
                            )
                          }
                        />
                        {c.nom}
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setAffectations((avant) => [...avant, { matiereId: "", classeIds: [] }])}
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
    </div>
  );
}
