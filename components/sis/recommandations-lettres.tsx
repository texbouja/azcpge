"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Archive, ArchiveRestore, Check, ChevronDown, Download, FileText, Loader2, MessageSquare, PenLine, Plus, RotateCcw, Send, Trash2, X } from "lucide-react";
import { Fil, type EtatDuFil } from "@/components/fils/fil";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { WopiEditor } from "@/components/files/wopi-editor";
import type { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { cn } from "@/lib/utils";

/**
 * **Les lettres** (chantier 0.97, lots 3 à 5) — un seul onglet, qui montre
 * à chacun ce qui le concerne : toutes à la direction et à la scolarité, les
 * siennes à l'enseignant et à l'élève ; les gestes suivent l'état.
 */
export type Vue = "direction" | "scolarite" | "enseignant" | "eleve";
type Etat = "demandee" | "declinee" | "a_ecrire" | "remise" | "rouverte" | "close";

interface Demande {
  id: string;
  eleveId: string;
  eleve: string;
  classe: string | null;
  etablissement: string | null;
  enseignantId: string;
  enseignant: string;
  organismeId: string;
  organisme: string;
  precision: string | null;
  dateLimite: string | null;
  origine: string;
  etat: Etat;
  demandeeLe: string;
  remiseLe: string | null;
  modele: string | null;
  lettre: { compte: string; noeud: string; nom: string } | null;
  aPdf: boolean;
  adresseEnseignant?: string | null;
  /** Le fil de la demande, entre l'élève et l'enseignant ; nul pour les autres. */
  messages: number | null;
}

export interface EtatDesLettres {
  annee: string;
  aujourdhui?: string;
  vue: Vue | null;
  moi: string | null;
  demandes: Demande[];
  organismes?: Array<{ id: string; nom: string }>;
  eleves?: Array<{ id: string; nom: string; classe: string }>;
  enseignants?: Array<{ id: string; nom: string; rang?: 0 | 1 | 2 }>;
  modeles?: Array<{ id: string; nom: string; organismeId: string | null; enseignantId: string | null }>;
  deuxiemeAnnee?: boolean;
}

type Agir = (adresse: string, init: RequestInit) => Promise<boolean>;
type Confirmer = ReturnType<typeof useConfirmDialog>["confirm"];

const entetes = () => getActiveAccountSlotHeaders();
const json = () => ({ "Content-Type": "application/json", ...entetes() });
const champ = "rounded-md border border-border bg-background px-2 py-1 text-sm";
/** Un jour mural (`2027-01-15`), écrit sans fuseau emprunté. */
const jourCourt = (j: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(Date.UTC(+j.slice(0, 4), +j.slice(5, 7) - 1, +j.slice(8, 10))));
const bouton = "inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50";
const ETATS: Etat[] = ["demandee", "declinee", "a_ecrire", "rouverte", "remise", "close"];
/** Ce qui attend l'enseignant, et que la direction peut clore. */
const enCoursDe = (e: Etat) => e === "demandee" || e === "a_ecrire" || e === "rouverte";

/** Télécharge un fichier de la lettre ; rend le code de refus, ou rien. */
async function telecharger(id: string, quoi: "pdf" | "docx" | "apercu", repli: string): Promise<string | null> {
  const r = await apiFetch(`/api/sis/recommandations/lettres/${encodeURIComponent(id)}/fichier?quoi=${quoi}`, { headers: entetes() }).catch(() => null);
  if (!r?.ok) return r ? (((await r.json().catch(() => ({}))) as { error?: string }).error ?? "indisponible") : "indisponible";
  const nom = /filename\*=UTF-8''([^;]+)/.exec(r.headers.get("Content-Disposition") ?? "")?.[1];
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = nom ? decodeURIComponent(nom) : repli;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return null;
}

export function Lettres({ etat, agir, confirm, signaler }: { etat: EtatDesLettres; agir: Agir; confirm: Confirmer; signaler: (code: string | null) => void }) {
  const t = useTranslations("sis");
  const locale = useLocale();
  const [convertit, setConvertit] = useState<string | null>(null);
  const depassee = (d: Demande) => !!d.dateLimite && !!etat.aujourdhui && d.dateLimite < etat.aujourdhui && (d.etat === "demandee" || d.etat === "a_ecrire" || d.etat === "rouverte");
  const client = useAuthStore((s) => s.client);
  const [classe, setClasse] = useEtatDeLEcran("classe");
  const [enseignant, setEnseignant] = useEtatDeLEcran("enseignant");
  const [filtreEtat, setFiltreEtat] = useEtatDeLEcran("etat");
  const [formulaire, setFormulaire] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [edite, setEdite] = useState<Demande | null>(null);

  const tout = etat.vue === "direction" || etat.vue === "scolarite";
  const peutDemander = etat.vue === "direction" || (etat.vue === "eleve" && !!etat.deuxiemeAnnee);

  const lesClasses = useMemo(() => [...new Set(etat.demandes.map((d) => d.classe).filter((c): c is string => !!c))].sort(), [etat.demandes]);
  const lesEnseignants = useMemo(() => [...new Map(etat.demandes.map((d) => [d.enseignantId, d.enseignant])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr")), [etat.demandes]);
  const montrees = etat.demandes.filter((d) => (!classe || d.classe === classe) && (!enseignant || d.enseignantId === enseignant) && (!filtreEtat || d.etat === filtreEtat));

  const geste = async (d: Demande, corps: Record<string, unknown>) => {
    setEnCours(d.id);
    await agir(`/api/sis/recommandations/lettres/${encodeURIComponent(d.id)}`, { method: "PATCH", headers: json(), body: JSON.stringify(corps) });
    setEnCours(null);
  };

  const aClore = montrees.filter((d) => enCoursDe(d.etat));
  const cloreTout = async () => {
    const oui = await confirm({ title: t("recommandations_clore_en_cours"), message: t("recommandations_clore_nombre", { n: aClore.length }), confirmText: t("recommandations_clore"), variant: "destructive" });
    if (oui) await agir("/api/sis/recommandations/lettres", { method: "PATCH", headers: json(), body: JSON.stringify({ action: "clore", ids: aClore.map((d) => d.id) }) });
  };

  const retirer = async (d: Demande) => {
    const oui = await confirm({ title: t("recommandations_retirer_demande"), message: `${d.eleve} — ${d.organisme}`, confirmText: t("recommandations_retirer"), variant: "destructive" });
    if (oui) await agir(`/api/sis/recommandations/lettres/${encodeURIComponent(d.id)}`, { method: "DELETE", headers: entetes() });
  };

  const decliner = async (d: Demande) => {
    const oui = await confirm({ title: t("recommandations_decliner_demande"), message: `${d.eleve} — ${d.organisme}`, confirmText: t("recommandations_decliner"), variant: "destructive" });
    if (oui) await geste(d, { action: "decliner" });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {tout && (
          <>
            <select aria-label={t("recommandations_classe")} value={classe} onChange={(e) => setClasse(e.target.value)} className={champ}>
              <option value="">{t("filtre_toutes_classes")}</option>
              {lesClasses.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select aria-label={t("recommandations_enseignant")} value={enseignant} onChange={(e) => setEnseignant(e.target.value)} className={champ}>
              <option value="">{t("recommandations_tout_enseignant")}</option>
              {lesEnseignants.map(([id, nom]) => (
                <option key={id} value={id}>
                  {nom}
                </option>
              ))}
            </select>
          </>
        )}
        {etat.demandes.length > 0 && (
          <select aria-label={t("recommandations_etat")} value={filtreEtat} onChange={(e) => setFiltreEtat(e.target.value)} className={champ}>
            <option value="">{t("recommandations_tout_etat")}</option>
            {ETATS.map((e) => (
              <option key={e} value={e}>
                {t(`recommandations_etat_${e}`)}
              </option>
            ))}
          </select>
        )}
        {etat.vue === "direction" && aClore.length > 0 && (
          <button type="button" onClick={() => void cloreTout()} title={t("recommandations_clore_aide")} className={cn(bouton, "py-1.5 text-sm")}>
            <Archive className="h-4 w-4" />
            {t("recommandations_clore_en_cours")} ({aClore.length})
          </button>
        )}
        {peutDemander && !formulaire && (
          <button type="button" onClick={() => setFormulaire(true)} className="ms-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            {t("recommandations_demander")}
          </button>
        )}
      </div>

      {formulaire && <Formulaire etat={etat} agir={agir} onFerme={() => setFormulaire(false)} />}

      {montrees.length === 0 ? (
        <p className="text-sm text-muted-foreground">{etat.demandes.length ? t("filtre_sans_reponse") : t("recommandations_aucune_lettre")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {montrees.map((d) => {
            const occupe = enCours === d.id;
            return (
              <li key={d.id} className="flex flex-col gap-2 p-3 md:flex-row md:flex-wrap md:items-center">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    {etat.vue !== "eleve" && <span className="font-medium">{d.eleve}</span>}
                    {etat.vue !== "eleve" && d.classe && <span className="text-xs text-muted-foreground">{d.classe}</span>}
                    {etat.vue !== "enseignant" && <span className={etat.vue === "eleve" ? "font-medium" : "text-sm"}>{d.enseignant}</span>}
                    {d.adresseEnseignant && (
                      <a href={`mailto:${d.adresseEnseignant}`} title={t("recommandations_adresse_enseignant")} className="break-all text-sm text-primary hover:underline">
                        {d.adresseEnseignant}
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                    <span>{d.organisme}</span>
                    {d.precision && <span>· {d.precision}</span>}
                    {d.dateLimite && (
                      <span
                        className={cn("tabular-nums", depassee(d) && "font-medium text-destructive")}
                        title={t(depassee(d) ? "recommandations_date_depassee" : "recommandations_date_limite")}
                      >
                        · {jourCourt(d.dateLimite, locale)}
                      </span>
                    )}
                    {d.modele && <span title={t("recommandations_modele")}>· {d.modele}</span>}
                  </div>
                </div>
                <span className={cn("w-fit shrink-0 rounded px-1.5 py-0.5 text-xs", d.etat === "remise" ? "bg-primary/10 text-primary" : d.etat === "declinee" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>
                  {t(`recommandations_etat_${d.etat}`)}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {occupe && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                  {/* Répondre : l'enseignant seul (Sadik, 12 déc.) ; la direction réattribue. */}
                  {etat.vue === "enseignant" && d.etat === "demandee" && (
                    <Accepter d={d} modeles={etat.modeles} occupe={occupe} onAccepte={(modeleId) => void geste(d, { action: "accepter", modeleId })} />
                  )}
                  {etat.vue === "enseignant" && d.etat === "demandee" && (
                    <button type="button" disabled={occupe} onClick={() => void decliner(d)} className={bouton}>
                      <X className="h-3.5 w-3.5" />
                      {t("recommandations_decliner")}
                    </button>
                  )}
                  {etat.vue === "direction" && (d.etat === "demandee" || d.etat === "declinee") && (
                    <select
                      aria-label={t("recommandations_reattribuer")}
                      title={t("recommandations_reattribuer")}
                      value=""
                      disabled={occupe}
                      onChange={(e) => e.target.value && void geste(d, { action: "reattribuer", enseignantId: e.target.value })}
                      className={cn(champ, "py-0.5 text-xs")}
                    >
                      <option value="">{t("recommandations_reattribuer")}</option>
                      {(etat.enseignants ?? [])
                        .filter((e) => e.id !== d.enseignantId)
                        .map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.nom}
                          </option>
                        ))}
                    </select>
                  )}
                  {etat.vue === "enseignant" && (d.etat === "a_ecrire" || d.etat === "rouverte") && d.lettre && client && (
                    <button type="button" onClick={() => setEdite(d)} className={bouton}>
                      <PenLine className="h-3.5 w-3.5" />
                      {t("recommandations_ecrire")}
                    </button>
                  )}
                  {etat.vue === "enseignant" && (d.etat === "a_ecrire" || d.etat === "rouverte") && (
                    <button type="button" disabled={occupe} onClick={() => void geste(d, { action: "remettre" })} title={t("recommandations_remettre_aide")} className={bouton}>
                      <Send className="h-3.5 w-3.5" />
                      {t("recommandations_remettre")}
                    </button>
                  )}
                  {etat.vue === "enseignant" && d.etat === "remise" && (
                    <button type="button" disabled={occupe} onClick={() => void geste(d, { action: "rouvrir" })} className={bouton}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t("recommandations_rouvrir")}
                    </button>
                  )}
                  {(etat.vue === "enseignant" || etat.vue === "direction") && d.lettre && (
                    <button type="button" onClick={() => void telecharger(d.id, "docx", d.lettre!.nom).then(signaler)} title={d.lettre.nom} className={bouton}>
                      <FileText className="h-3.5 w-3.5" />
                      Word
                    </button>
                  )}
                  {etat.vue === "enseignant" && d.lettre && (
                    <button
                      type="button"
                      disabled={convertit === d.id}
                      onClick={() => {
                        setConvertit(d.id);
                        void telecharger(d.id, "apercu", "lettre.pdf").then(signaler).finally(() => setConvertit(null));
                      }}
                      title={t("recommandations_apercu_pdf_aide")}
                      className={bouton}
                    >
                      {convertit === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      PDF
                    </button>
                  )}
                  {d.aPdf && etat.vue !== "scolarite" && etat.vue !== "enseignant" && (
                    <button type="button" onClick={() => void telecharger(d.id, "pdf", "lettre.pdf").then(signaler)} className={cn(bouton, etat.vue === "eleve" && "border-primary text-primary")}>
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>
                  )}
                  {etat.vue === "direction" && enCoursDe(d.etat) && (
                    <button type="button" disabled={occupe} onClick={() => void geste(d, { action: "clore" })} title={t("recommandations_clore_aide")} className={bouton}>
                      <Archive className="h-3.5 w-3.5" />
                      {t("recommandations_clore")}
                    </button>
                  )}
                  {etat.vue === "direction" && d.etat === "close" && (
                    <button type="button" disabled={occupe} onClick={() => void geste(d, { action: "retablir" })} className={bouton}>
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      {t("recommandations_retablir")}
                    </button>
                  )}
                  {((etat.vue === "eleve" && (d.etat === "demandee" || d.etat === "declinee")) || etat.vue === "direction") && (
                    <button type="button" onClick={() => void retirer(d)} aria-label={t("recommandations_retirer")} title={t("recommandations_retirer")} className="rounded-md p-1.5 text-destructive hover:bg-muted">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {d.messages !== null && <FilDeLaDemande id={d.id} nombre={d.messages} />}
              </li>
            );
          })}
        </ul>
      )}
      {edite?.lettre && client && (
        <WopiEditor target={{ kind: "file", id: edite.lettre.noeud, name: edite.lettre.nom }} accountId={client.getFilesAccountId()} onClose={() => setEdite(null)} />
      )}
    </div>
  );
}

/** **Accepter**, et au besoin choisir un autre modèle que celui qui convient. */
function Accepter({ d, modeles, occupe, onAccepte }: { d: Demande; modeles?: EtatDesLettres["modeles"]; occupe: boolean; onAccepte: (modeleId: string | null) => void }) {
  const t = useTranslations("sis");
  const siens = (modeles ?? []).filter((m) => m.organismeId === null || m.organismeId === d.organismeId);
  const [modele, setModele] = useState("");
  return (
    <span className="inline-flex items-center gap-1">
      {siens.length > 1 && (
        <select aria-label={t("recommandations_modele")} value={modele} onChange={(e) => setModele(e.target.value)} className={cn(champ, "max-w-40 py-0.5 text-xs")}>
          <option value="">{t("recommandations_modele_auto")}</option>
          {siens.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </select>
      )}
      <button type="button" disabled={occupe} onClick={() => onAccepte(modele || null)} className={cn(bouton, "border-primary text-primary")}>
        <Check className="h-3.5 w-3.5" />
        {t("recommandations_accepter")}
      </button>
    </span>
  );
}

/** **Demander une lettre** : la direction pour un élève, l'élève pour lui. */
function Formulaire({ etat, agir, onFerme }: { etat: EtatDesLettres; agir: Agir; onFerme: () => void }) {
  const t = useTranslations("sis");
  const [eleveId, setEleveId] = useState("");
  const [enseignantId, setEnseignantId] = useState("");
  const [organismeId, setOrganismeId] = useState(etat.organismes?.length === 1 ? etat.organismes[0].id : "");
  const [precision, setPrecision] = useState("");
  const [dateLimite, setDateLimite] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const direction = etat.vue === "direction";
  const pret = (!direction || eleveId) && enseignantId && organismeId;

  const classes = useMemo(() => [...new Set((etat.eleves ?? []).map((e) => e.classe))], [etat.eleves]);
  const groupes: Array<[string, NonNullable<EtatDesLettres["enseignants"]>]> = direction
    ? [["", etat.enseignants ?? []]]
    : ([0, 1, 2] as const).map((r) => [t(`recommandations_enseignants_${r}`), (etat.enseignants ?? []).filter((e) => e.rang === r)]);

  const envoyer = async () => {
    if (!pret) return;
    setEnvoi(true);
    const ok = await agir("/api/sis/recommandations/lettres", {
      method: "POST",
      headers: json(),
      body: JSON.stringify({ eleveId: direction ? eleveId : undefined, enseignantId, organismeId, precision, dateLimite: dateLimite || null }),
    });
    setEnvoi(false);
    if (ok) onFerme();
  };

  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-md border border-border p-3 sm:grid-cols-2 [&_input]:min-w-0 [&_select]:w-full [&_select]:min-w-0"
      onSubmit={(e) => {
        e.preventDefault();
        void envoyer();
      }}
    >
      {direction && (
        <select aria-label={t("recommandations_eleve")} value={eleveId} onChange={(e) => setEleveId(e.target.value)} className={champ}>
          <option value="">{t("recommandations_eleve")}</option>
          {classes.map((c) => (
            <optgroup key={c} label={c}>
              {(etat.eleves ?? [])
                .filter((e) => e.classe === c)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nom}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      )}
      <select aria-label={t("recommandations_organisme")} value={organismeId} onChange={(e) => setOrganismeId(e.target.value)} className={champ}>
        <option value="">{t("recommandations_organisme")}</option>
        {(etat.organismes ?? []).map((o) => (
          <option key={o.id} value={o.id}>
            {o.nom}
          </option>
        ))}
      </select>
      <select aria-label={t("recommandations_enseignant")} value={enseignantId} onChange={(e) => setEnseignantId(e.target.value)} className={champ}>
        <option value="">{t("recommandations_enseignant")}</option>
        {groupes.map(([titre, liste]) =>
          titre ? (
            liste.length > 0 && (
              <optgroup key={titre} label={titre}>
                {liste.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nom}
                  </option>
                ))}
              </optgroup>
            )
          ) : (
            liste.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nom}
              </option>
            ))
          )
        )}
      </select>
      <input aria-label={t("recommandations_precision")} placeholder={t("recommandations_precision")} value={precision} onChange={(e) => setPrecision(e.target.value)} className={cn(champ, "w-full")} />
      <label className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t("recommandations_date_limite")}</span>
        <input type="date" value={dateLimite} onChange={(e) => setDateLimite(e.target.value)} className={champ} />
      </label>
      <div className="flex items-center justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={onFerme} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
          {t("annuler")}
        </button>
        <button type="submit" disabled={!pret || envoi} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {envoi && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("recommandations_demander")}
        </button>
      </div>
    </form>
  );
}

/** **Le fil d'une demande** — replié sous elle ; déplié, ses messages et de quoi écrire à l'autre. */
function FilDeLaDemande({ id, nombre }: { id: string; nombre: number }) {
  const t = useTranslations("sis");
  const [ouvert, setOuvert] = useState(false);
  const [n, setN] = useState(nombre);
  return (
    <div className="md:basis-full">
      <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <MessageSquare className="h-3.5 w-3.5" />
        {t("recommandations_messages")}
        {n ? <span className="tabular-nums">({n})</span> : null}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !ouvert && "-rotate-90")} />
      </button>
      {ouvert && (
        <div className="mt-2 max-w-[72ch]">
          <Fil adresse={`/api/sis/recommandations/lettres/${encodeURIComponent(id)}/fil`} onChange={(e: EtatDuFil) => setN(e.messages.length)} />
        </div>
      )}
    </div>
  );
}
