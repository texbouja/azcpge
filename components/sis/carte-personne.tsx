"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, KeyRound, Loader2, Phone, RefreshCw, Send, UserMinus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { useSisStore } from "@/stores/sis-store";
import { FenetreDeSortie } from "@/components/sis/fenetre-de-sortie";
import { adresseProposee, domaineDe } from "@/lib/sis/adresse";
import { STATUTS, seSaisit } from "@/lib/sis/cursus";
import { cn } from "@/lib/utils";
import type { Ligne } from "@/components/sis/grille";

/**
 * **Une personne de l'annuaire, sur sa carte** (chantier 0.13.2).
 *
 * Pliée, une ligne : ce qu'on cherche d'un coup d'œil. Dépliée, ses champs,
 * **éditables en place** — la fenêtre d'édition est partie, comme à l'import
 * (0.13, lot 7). Rien ne part à la sortie d'un champ : une carte modifiée
 * s'inscrit au registre de l'écran, et c'est le bouton Enregistrer de
 * l'écran qui les écrit toutes.
 *
 * Inscrire n'est pas activer : aucun compte n'est créé ici, et la poussée dans
 * l'annuaire est un second geste. L'adresse du centre est **proposée** et
 * jamais imposée — deux homonymes existent —, et se fige dès qu'un compte
 * existe : elle est la clé qui relie la personne à son compte.
 */
export interface Classe {
  id: string;
  nom: string;
  annee: string;
  /** 1 ou 2 — c'est elle qui dit si le statut de cursus se saisit. */
  anneeDeCycle: number;
}

export interface Matiere {
  id: string;
  nom: string;
  nomCourt: string;
}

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

/** Ce qu'une carte modifiée confie à l'écran, pour l'enregistrement commun. */
export interface CarteModifiee {
  /** Les classes reprises à un autre professeur : l'effet large s'annonce. */
  reprises: () => string[];
  /** Écrit la carte ; `true` si tout est passé. */
  enregistrer: () => Promise<boolean>;
}

export interface CartePersonneProps {
  /** Absente : une personne à inscrire. */
  ligne: Ligne | null;
  portee: string;
  ouverte: boolean;
  onBasculer?: () => void;
  peutEcrire: boolean;
  classesDispo: Classe[];
  matieresDispo: Matiere[];
  statutImplicite?: string;
  classeImplicite?: string;
  cochee: boolean;
  onCocher: () => void;
  enCours: boolean;
  onInviter: () => void;
  /** Une personne entrée : un nouveau mot de passe (0.15.3). */
  onReinitialiser?: () => void;
  onSynchroniser: () => void;
  /** La carte s'inscrit au registre quand elle change, s'en retire quand elle est écrite. */
  onModifiee: (modifiee: CarteModifiee | null) => void;
  /** Une personne nouvelle, écrite : son identifiant. */
  onEcrite: (id: string | null) => void;
  /** L'élève est sorti du centre (0.02.10) : sa carte s'en va. */
  onSortie?: () => void;
}

/**
 * **Qui suit une scolarité.** Un candidat et un élève en suivent une ; un
 * enseignant tient à ses classes par ses affectations, un membre de
 * l'administration à aucune.
 */
const suitUneScolarite = (s: string) => s !== "enseignant" && s !== "administration" && s !== "direction";

export function CartePersonne({
  ligne,
  portee,
  ouverte,
  onBasculer,
  peutEcrire,
  classesDispo,
  matieresDispo,
  statutImplicite,
  classeImplicite,
  cochee,
  onCocher,
  enCours,
  onInviter,
  onReinitialiser,
  onSynchroniser,
  onModifiee,
  onEcrite,
  onSortie,
}: CartePersonneProps) {
  const t = useTranslations("sis");
  // La sortie d'un élève est un geste de la direction (0.02.10).
  const deLaDirection = useSisStore((s) => !!s.session?.roles.some((r) => r === "superStaff" || r === "admin"));
  const [sortie, setSortie] = useState(false);
  const username = useAuthStore((s) => s.username);
  const domaine = useMemo(() => domaineDe(username ?? "") ?? "", [username]);
  const personneId = ligne?.id ?? null;
  const correction = personneId !== null;

  /** La fiche est lue, ou en cours de lecture : un ref, que l'effet ne suit pas. */
  const chargeRef = useRef(false);
  const [chargement, setChargement] = useState(false);
  const [prenom, setPrenom] = useState(ligne?.prenom ?? "");
  const [nom, setNom] = useState(ligne?.nom ?? "");
  const [email, setEmail] = useState(ligne?.email ?? "");
  const [emailTouche, setEmailTouche] = useState(correction);
  const [adresseFigee, setAdresseFigee] = useState(ligne ? ligne.compte !== "absent" : false);
  const [mailSecondaire, setMailSecondaire] = useState(ligne?.mailSecondaire ?? "");
  const [codeInscription, setCodeInscription] = useState("");
  const [statut, setStatut] = useState(ligne?.statut ?? statutImplicite ?? "candidat");
  const [classeId, setClasseId] = useState(ligne?.classeId ?? classeImplicite ?? "");
  const [statutCursus, setStatutCursus] = useState("");
  /** Les matières dont l'élève est dispensé cette année (0.04.12) : ses épreuves écrites et orales. */
  const [dispenses, setDispenses] = useState<string[]>([]);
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
  const [modifiee, setModifiee] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  // La fiche entière ne se lit qu'au premier dépli : cent cartes pliées ne
  // coûtent qu'une liste.
  useEffect(() => {
    if (!ouverte || chargeRef.current) return;
    chargeRef.current = true;
    if (!personneId) return;
    let vivant = true;
    let fini = false;
    setChargement(true);

    (async () => {
      try {
        const reponse = await apiFetch(`/api/sis/personnes/${personneId}`, { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!reponse.ok) {
          setErreur("indisponible");
          return;
        }
        const corps = (await reponse.json()) as {
          personne: { prenom: string; nom: string; email: string; mailSecondaire: string | null; codeInscription?: string | null; statut: string };
          inscription: { classeId: string; statutCursus: string | null } | null;
          dispenses?: string[];
          compte: string;
          attributs: Attribut[];
          affectations?: Affectation[];
          detenteurs?: Detenteur[];
          aujourdhui?: string;
        };
        setPrenom(corps.personne.prenom);
        setNom(corps.personne.nom);
        setEmail(corps.personne.email);
        setMailSecondaire(corps.personne.mailSecondaire ?? "");
        setCodeInscription(corps.personne.codeInscription ?? "");
        setStatut(corps.personne.statut);
        setClasseId(corps.inscription?.classeId ?? "");
        setStatutCursus(corps.inscription?.statutCursus ?? "");
        setDispenses(corps.dispenses ?? []);
        setAttributs(corps.attributs ?? []);
        setAffectations((corps.affectations ?? []).map((a) => ({ matiereId: a.matiereId, charges: a.charges })));
        setDetenteurs(corps.detenteurs ?? []);
        setAujourdhui(corps.aujourdhui ?? null);
        setAdresseFigee(corps.compte !== "absent");
      } catch {
        setErreur("indisponible");
      } finally {
        fini = true;
        if (vivant) setChargement(false);
      }
    })();

    // Une lecture interrompue se refait au prochain dépli.
    return () => {
      vivant = false;
      if (!fini) chargeRef.current = false;
    };
  }, [ouverte, personneId]);

  // Tant que personne n'a touché à l'adresse, elle suit les noms saisis.
  useEffect(() => {
    if (emailTouche || !domaine) return;
    setEmail(adresseProposee(prenom, nom, domaine));
  }, [prenom, nom, domaine, emailTouche]);

  const classe = classesDispo.find((c) => c.id === classeId);

  /** Qui tient cette paire aujourd'hui, si ce n'est pas la personne éditée. */
  const sortantDe = (matiereId: string, idClasse: string) =>
    detenteurs.find((d) => d.matiereId === matiereId && d.classeId === idClasse && d.personneId !== personneId);

  const reprises = () =>
    statut !== "enseignant"
      ? []
      : affectations.flatMap((a) =>
          a.charges
            .map((c) => ({ charge: c, sortant: sortantDe(a.matiereId, c.classeId) }))
            .filter((x) => x.sortant)
            .map(
              (x) =>
                `${classesDispo.find((c) => c.id === x.charge.classeId)?.nom ?? x.charge.classeId} — ` +
                `${matieresDispo.find((m) => m.id === a.matiereId)?.nom ?? a.matiereId} : ${x.sortant!.qui}`
            )
        );

  const enregistrer = async (): Promise<boolean> => {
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
          dispenses: classeId ? dispenses : undefined,
          // Une valeur vide efface le champ : « pas de téléphone » et
          // « téléphone effacé » ne doivent pas se ressembler en base.
          attributs: Object.fromEntries(attributs.map((a) => [a.id, a.valeur ?? ""])),
        }),
      });

      if (!reponse.ok) {
        const corps = (await reponse.json().catch(() => ({}))) as { error?: string; champs?: string[] };
        setErreur(corps.error ?? "indisponible");
        setChampsFautifs(corps.champs ?? []);
        return false;
      }

      const cible = correction ? personneId : ((await reponse.json().catch(() => ({}))) as { id?: string }).id ?? null;

      // **Les affectations sont un second geste**, et il ne part que si le
      // premier a réussi : une fiche à moitié écrite vaut mieux qu'une fiche
      // dont les affectations parlent d'une personne qui n'existe pas.
      const anneeCourante = classesDispo[0]?.annee;
      if (statut === "enseignant" && cible && anneeCourante) {
        const r = await apiFetch(`/api/sis/personnes/${cible}/affectations`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({
            annee: anneeCourante,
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
        if (!r.ok) {
          const corps = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(corps.error ?? "indisponible");
          setChampsFautifs(["matiereId"]);
          return false;
        }
      }

      setModifiee(false);
      onEcrite(cible);
      return true;
    } catch {
      setErreur("indisponible");
      return false;
    }
  };

  // Le registre de l'écran appelle toujours la dernière version : l'état de
  // la carte change à chaque frappe.
  const enregistrerRef = useRef(enregistrer);
  const reprisesRef = useRef(reprises);
  useEffect(() => {
    enregistrerRef.current = enregistrer;
    reprisesRef.current = reprises;
  });

  const inscrite = useRef(false);
  useEffect(() => {
    if (modifiee && !inscrite.current) {
      inscrite.current = true;
      onModifiee({ enregistrer: () => enregistrerRef.current(), reprises: () => reprisesRef.current() });
    } else if (!modifiee && inscrite.current) {
      inscrite.current = false;
      onModifiee(null);
    }
  }, [modifiee, onModifiee]);

  useEffect(() => () => {
    if (inscrite.current) onModifiee(null);
  }, [onModifiee]);

  /** Chaque saisie passe par ici : elle marque la carte. */
  const poser = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setModifiee(true);
  };

  const champ = (nomChamp: string) =>
    cn(
      "w-full rounded-md border bg-background px-2 py-1.5 text-sm disabled:opacity-60",
      champsFautifs.includes(nomChamp) ? "border-red-500" : "border-border"
    );
  const fige = !peutEcrire;
  const resume =
    portee === "administration" || portee === "direction"
      ? ligne?.titre
      : portee === "enseignants"
        ? ligne?.matieres
        : portee === "candidats"
          ? ligne?.rangAdmission && t("rang_court", { rang: ligne.rangAdmission })
          : [ligne?.classe, ligne?.statutCursus, ligne?.rangAdmission && t("rang_court", { rang: ligne.rangAdmission })]
              .filter(Boolean)
              .join(" · ");
  const invitable = !!ligne && estInvitable(ligne);
  // Invitée sans avoir rejoint : le même bouton relance, avec un lien neuf (0.18).
  const relance = !!ligne && ligne.etatInvitation !== "jamaisInvitee";
  const titre = ligne ? `${ligne.prenom} ${ligne.nom}` : `${prenom} ${nom}`.trim() || t("personne_nouvelle");

  return (
    <li
      className={cn(
        "rounded-md border",
        erreur ? "border-red-500/60 bg-red-500/5" : modifiee ? "border-primary/60" : "border-border"
      )}
    >
      <div className="flex items-center gap-2 px-3 py-2">
        {peutEcrire && ligne && (
          <input type="checkbox" checked={cochee} onChange={onCocher} aria-label={titre} className="flex-none" />
        )}
        <button
          type="button"
          aria-expanded={ouverte}
          onClick={onBasculer}
          disabled={!onBasculer}
          className="flex min-w-0 flex-1 items-center gap-2 text-start"
        >
          <ChevronDown className={cn("w-4 h-4 flex-none text-muted-foreground transition-transform", !ouverte && "-rotate-90")} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{titre}</span>
            <span className="block truncate text-xs text-muted-foreground">{ligne?.email ?? email}</span>
          </span>
          {resume && <span className="ms-auto hidden sm:block truncate text-xs text-muted-foreground">{resume}</span>}
        </button>

        {ligne?.acces && (
          <span
            title={
              ligne.acces.etat === "refusee"
                ? ligne.acces.cause ?? undefined
                : ligne.acces.derniereConnexion
                  ? t("acces_derniere_connexion", { jour: ligne.acces.derniereConnexion })
                  : undefined
            }
            className={cn(
              "flex-none rounded px-1.5 py-0.5 text-xs tabular-nums",
              ligne.acces.etat === "rejoint" && "text-emerald-700 dark:text-emerald-400",
              (ligne.acces.etat === "refusee" || ligne.acces.etat === "expiree") && "text-red-600 dark:text-red-400",
              (ligne.acces.etat === "invitee" || ligne.acces.etat === "a_inviter") && "text-muted-foreground"
            )}
          >
            {t(
              ligne.acces.etat === "refusee" && ligne.acces.cause === "noRecipients" ? "acces_adresse_refusee" : `acces_${ligne.acces.etat}`,
              { jour: ligne.acces.le ?? "" }
            )}
          </span>
        )}

        {ligne?.telephone && (
          <a
            href={`tel:${ligne.telephone.replace(/\s/g, "")}`}
            title={ligne.telephone}
            className="flex-none inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs hover:bg-muted"
          >
            <Phone className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden md:inline">{ligne.telephone}</span>
          </a>
        )}

        {peutEcrire && ligne && (
          <>
            {/* Entrée : le bouton d'invitation devient *Réinitialiser* (0.15.3). */}
            {ligne.acces?.etat === "rejoint" && onReinitialiser ? (
              <button
                type="button"
                onClick={onReinitialiser}
                disabled={!ligne.mailSecondaire}
                title={ligne.mailSecondaire ? t("reinitialiser") : t("sans_canal")}
                aria-label={t("reinitialiser")}
                className="flex-none rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onInviter}
                disabled={!invitable}
                title={
                  !ligne.mailSecondaire
                    ? t("sans_canal")
                    : invitable
                      ? t(relance ? "relancer" : "inviter")
                      : t(ligne.acces?.etat === "rejoint" ? "deja_rejointe" : "deja_invitee")
                }
                className="flex-none rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onSynchroniser}
              disabled={!ligne.aSynchroniser || enCours}
              title={ligne.aSynchroniser ? t("a_synchroniser") : t("deja_synchronisee")}
              className={cn(
                "flex-none rounded-md border p-1.5 hover:bg-muted disabled:opacity-40",
                ligne.aSynchroniser ? "border-primary text-primary" : "border-border"
              )}
            >
              {enCours ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            </button>
          </>
        )}
      </div>

      {resume && <p className="sm:hidden px-3 -mt-1 pb-2 ps-9 text-xs text-muted-foreground">{resume}</p>}

      {ouverte && (
        <div className="border-t border-border px-3 py-3 space-y-3">
          {chargement ? (
            <div className="flex justify-center py-2">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Champ libelle={t("champ_nom")}>
                  <input value={nom} disabled={fige} onChange={(e) => poser(setNom)(e.target.value)} className={champ("nom")} />
                </Champ>
                <Champ libelle={t("champ_prenom")}>
                  <input value={prenom} disabled={fige} onChange={(e) => poser(setPrenom)(e.target.value)} className={champ("prenom")} />
                </Champ>
                <Champ libelle={t("champ_email")}>
                  <input
                    value={email}
                    disabled={fige || adresseFigee}
                    title={adresseFigee ? t("champ_email_figee") : t("champ_email_aide")}
                    onChange={(e) => {
                      setEmailTouche(true);
                      poser(setEmail)(e.target.value);
                    }}
                    className={champ("email")}
                  />
                </Champ>
                <Champ libelle={t("champ_mail_secondaire")}>
                  <input
                    value={mailSecondaire}
                    disabled={fige}
                    title={t("champ_mail_secondaire_aide")}
                    onChange={(e) => poser(setMailSecondaire)(e.target.value)}
                    className={champ("mailSecondaire")}
                  />
                </Champ>
                {suitUneScolarite(statut) && (
                  <Champ libelle={t("champ_code_inscription")}>
                    <input
                      value={codeInscription}
                      disabled={fige}
                      onChange={(e) => poser(setCodeInscription)(e.target.value)}
                      className={champ("codeInscription")}
                    />
                  </Champ>
                )}
                {suitUneScolarite(statut) && (
                  <Champ libelle={t("champ_classe")}>
                    {/* **Le statut d'un élève ne se saisit pas** : être inscrit
                        en classe est être élève. */}
                    <select
                      value={classeId}
                      disabled={fige}
                      title={classeId ? t("statut_deduit_eleve") : t("statut_deduit_candidat")}
                      onChange={(e) => poser(setClasseId)(e.target.value)}
                      className={champ("classeId")}
                    >
                      <option value="">{t("champ_classe_aucune")}</option>
                      {classesDispo.map((c) => (
                        <option key={c.id} value={c.id}>{c.nom}</option>
                      ))}
                    </select>
                  </Champ>
                )}
                {suitUneScolarite(statut) && classeId && seSaisit(classe?.anneeDeCycle) && (
                  <Champ libelle={t("champ_statut_eleve")}>
                    <select
                      value={statutCursus}
                      disabled={fige}
                      title={t("champ_statut_eleve_aide")}
                      onChange={(e) => poser(setStatutCursus)(e.target.value)}
                      className={champ("statutCursus")}
                    >
                      <option value="">{t("champ_statut_cursus_aucun")}</option>
                      {STATUTS.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </Champ>
                )}
                {suitUneScolarite(statut) && classeId && (
                  <Champ libelle={t("champ_dispenses")}>
                    {/* Dispensé d'une matière (0.04.12) : ni DS ni colle, et la moyenne générale sans elle. */}
                    <div className={cn(champ("dispenses"), "flex min-h-[2.125rem] flex-wrap items-center gap-1")} title={t("champ_dispenses_aide")}>
                      {dispenses.map((m) => (
                        <span key={m} className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 ps-2 pe-1 text-xs">
                          {matieresDispo.find((x) => x.id === m)?.nom ?? m}
                          {!fige && (
                            <button type="button" onClick={() => poser(setDispenses)(dispenses.filter((x) => x !== m))} aria-label={t("retirer")} className="rounded-full p-0.5 hover:bg-background">
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </span>
                      ))}
                      {!fige && matieresDispo.some((x) => !dispenses.includes(x.id)) && (
                        <select
                          value=""
                          onChange={(e) => e.target.value && poser(setDispenses)([...dispenses, e.target.value])}
                          aria-label={t("champ_dispenses")}
                          className="min-w-0 flex-1 bg-transparent text-sm text-muted-foreground outline-none"
                        >
                          <option value="">{dispenses.length ? "+" : t("champ_dispenses_aucune")}</option>
                          {matieresDispo.filter((x) => !dispenses.includes(x.id)).map((x) => (
                            <option key={x.id} value={x.id}>{x.nom}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </Champ>
                )}
                {attributs.map((a, index) => (
                  <Champ key={a.id} libelle={a.libelle}>
                    <input
                      // Le type vient de la base : un `date` au calendrier, un
                      // `nombre` au pavé numérique.
                      type={a.type === "date" ? "date" : a.type === "nombre" ? "number" : "text"}
                      step={a.type === "nombre" ? "0.01" : undefined}
                      value={a.valeur ?? ""}
                      disabled={fige}
                      onChange={(e) =>
                        poser(setAttributs)(attributs.map((autre, i) => (i === index ? { ...autre, valeur: e.target.value } : autre)))
                      }
                      className={champ(a.id)}
                    />
                  </Champ>
                ))}
              </div>

              {statut === "enseignant" && (
                <Affectations
                  affectations={affectations}
                  onChange={poser(setAffectations)}
                  fige={fige}
                  classesDispo={classesDispo}
                  matieresDispo={matieresDispo}
                  sortantDe={sortantDe}
                  aujourdhui={aujourdhui}
                  fautif={champsFautifs.includes("matiereId")}
                />
              )}

              {erreur && <p role="alert" className="text-sm text-red-500">{t.has(`erreur_${erreur}`) ? t(`erreur_${erreur}`) : t("erreur_indisponible")}</p>}

              {deLaDirection && personneId && ligne?.statut === "eleve" && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSortie(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10"
                  >
                    <UserMinus className="h-4 w-4" />
                    {t("desinscrire")}
                  </button>
                </div>
              )}
              {sortie && personneId && (
                <FenetreDeSortie
                  personneId={personneId}
                  onFerme={() => setSortie(false)}
                  onSortie={() => {
                    setSortie(false);
                    onSortie?.();
                  }}
                />
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

function Champ({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-0.5">
      <span className="block text-xs text-muted-foreground">{libelle}</span>
      {children}
    </label>
  );
}

/**
 * **Les affectations d'un professeur** : une matière, les classes où il
 * l'enseigne, et autant de fois qu'il enseigne de matières. Une classe tenue
 * par un autre porte son nom : la cocher la lui retire, et cela se voit avant
 * le geste.
 */
function Affectations({
  affectations,
  onChange,
  fige,
  classesDispo,
  matieresDispo,
  sortantDe,
  aujourdhui,
  fautif,
}: {
  affectations: Affectation[];
  onChange: (a: Affectation[]) => void;
  fige: boolean;
  classesDispo: Classe[];
  matieresDispo: Matiere[];
  sortantDe: (matiereId: string, classeId: string) => Detenteur | undefined;
  aujourdhui: string | null;
  fautif: boolean;
}) {
  const t = useTranslations("sis");
  const changer = (index: number, f: (a: Affectation) => Affectation) =>
    onChange(affectations.map((a, i) => (i === index ? f(a) : a)));
  const changerCharge = (index: number, classeId: string, f: (c: Charge) => Charge) =>
    changer(index, (a) => ({ ...a, charges: a.charges.map((c) => (c.classeId === classeId ? f(c) : c)) }));

  return (
    <section className="space-y-2">
      <h3 className="text-xs text-muted-foreground">{t("champ_affectations")}</h3>
      {affectations.map((a, index) => (
        <div key={index} className={cn("space-y-2 rounded-md border p-2", fautif ? "border-red-500" : "border-border")}>
          <div className="flex items-center gap-2">
            <select
              value={a.matiereId}
              disabled={fige}
              onChange={(e) => changer(index, (x) => ({ ...x, matiereId: e.target.value }))}
              className="flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-sm disabled:opacity-60"
            >
              <option value="">{t("champ_matiere_aucune")}</option>
              {matieresDispo.map((m) => (
                <option key={m.id} value={m.id}>{m.nom}</option>
              ))}
            </select>
            {!fige && (
              <button
                type="button"
                onClick={() => onChange(affectations.filter((_, i) => i !== index))}
                className="rounded-md border border-border px-2 py-1.5 text-xs hover:bg-muted"
              >
                {t("retirer")}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {classesDispo.map((c) => {
              const sortant = a.matiereId ? sortantDe(a.matiereId, c.id) : undefined;
              const tenue = a.charges.some((ch) => ch.classeId === c.id);
              return (
                <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={tenue}
                    disabled={fige}
                    onChange={() =>
                      changer(index, (x) => ({
                        ...x,
                        charges: tenue
                          ? x.charges.filter((ch) => ch.classeId !== c.id)
                          : // Une reprise commence aujourd'hui ; une prise
                            // fraîche laisse la route poser la rentrée.
                            [...x.charges, { classeId: c.id, depuis: sortant ? aujourdhui : null, notesAnterieures: false }],
                      }))
                    }
                  />
                  {c.nom}
                  {sortant && (
                    <span title={t("affectation_deja_tenue")} className="text-xs text-muted-foreground">
                      {sortant.qui}
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          {/* La prise de charge et la clause n'apparaissent que sur une
              reprise : sans sortant, ni frontière à tracer ni passé à ouvrir. */}
          {a.charges
            .filter((ch) => a.matiereId && sortantDe(a.matiereId, ch.classeId))
            .map((ch) => (
              <div key={ch.classeId} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-muted/50 px-2 py-1.5 text-sm">
                <span className="font-medium">{classesDispo.find((c) => c.id === ch.classeId)?.nom ?? ch.classeId}</span>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">{t("champ_depuis")}</span>
                  <input
                    type="date"
                    value={ch.depuis ?? ""}
                    disabled={fige}
                    title={t("champ_depuis_aide")}
                    onChange={(e) => changerCharge(index, ch.classeId, (x) => ({ ...x, depuis: e.target.value || null }))}
                    className="rounded-md border border-border bg-background px-2 py-1 text-sm"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5" title={t("champ_notes_anterieures_aide")}>
                  <input
                    type="checkbox"
                    checked={ch.notesAnterieures}
                    disabled={fige}
                    onChange={() => changerCharge(index, ch.classeId, (x) => ({ ...x, notesAnterieures: !x.notesAnterieures }))}
                  />
                  <span className="text-xs">{t("champ_notes_anterieures")}</span>
                </label>
              </div>
            ))}
        </div>
      ))}
      {!fige && (
        <button
          type="button"
          onClick={() => onChange([...affectations, { matiereId: "", charges: [] }])}
          className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          {t("ajouter_matiere")}
        </button>
      )}
    </section>
  );
}

/**
 * **Qui peut recevoir une invitation** (0.18) : une adresse personnelle, et
 * pas encore rejoint — jamais invitée, ou invitée sans suite (on relance).
 */
export function estInvitable(ligne: Ligne): boolean {
  if (!ligne.mailSecondaire) return false;
  if (ligne.etatInvitation === "jamaisInvitee") return true;
  return ligne.acces?.etat === "invitee" || ligne.acces?.etat === "expiree";
}
