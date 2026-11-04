"use client";

import { FORMATS_D_IMPORT } from "@/lib/files/formats";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { OeilPdf, estUnPdf } from "@/components/lms/lecture-pdf";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Check, ChevronRight, Download, Loader2, MessageSquare, Paperclip, Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn, formatFileSize } from "@/lib/utils";
import { refusDeQuota, type RefusDeQuota } from "@/lib/quota/refus";
import { TexteDeMessage } from "@/components/fils/texte";
import { Fil, type EtatDuFil } from "@/components/fils/fil";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Suivi des élèves** (chantier 0.90, lots 6 et 7 ; 0.90.2) — les cartes
 * TIPE. La direction les voit toutes ; l'encadrant, les siennes, et celles
 * des élèves qui le demandent, à qui il répond ; l'élève, la sienne, où il
 * écrit son titre, dépose ses pièces et choisit son encadrant. Sous les
 * pièces, le fil de l'élève et de son encadrant (0.90.3).
 */
export interface Carte {
  eleveId: string;
  prenom: string;
  nom: string;
  classeId: string;
  titre: string | null;
  matiereId: string | null;
  encadrantId: string | null;
  encadrant: string | null;
  demande: { id: string; encadrantId: string | null; encadrant: string | null; matiereId: string; demandeeLe: string } | null;
  pieces: number;
  messages: number;
}

export interface Choix {
  jusquA: string | null;
  ouvert: boolean;
  encadrants: Array<{ personneId: string; prenom: string; nom: string; matiereId: string; eleves: number }>;
}

export interface Echeance {
  id: string;
  libelle: string;
  sorte: string | null;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  description: string | null;
  classeIds: string[];
}

export interface Piece {
  id: string;
  nom: string;
  type: string | null;
  taille: number | null;
  deposeeLe: string;
  blobId: string | null;
}

export interface Etat {
  annee: string;
  maintenant: string;
  vue: "direction" | "encadrant" | "eleve" | null;
  tranche: boolean;
  repond: boolean;
  moi: string | null;
  choix: Choix | null;
  ecrit: boolean;
  classes: Array<{ id: string; nom: string }>;
  matieres: Array<{ id: string; nom: string }>;
  cartes: Carte[];
  echeances: Echeance[];
  pieces: { lmsId: string | null; pieces: Piece[] } | null;
}

const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;
/** `AAAA-MM-JJ HH:MM` → `JJ/MM HH:MM`. */
const quand = (murale: string) => `${court(murale.slice(0, 10))} ${murale.slice(11, 16)}`;
export const cloture = (e: Echeance) => `${e.finLe} ${e.heureFin.slice(0, 5)}`;

/** Le suivi TIPE de qui regarde, et ses gestes — *Suivi des élèves* et *Mon TIPE*. */
export function useSuiviTipe(auChargement?: (e: Etat) => void) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const auChargementRef = useRef(auChargement);
  auChargementRef.current = auChargement;

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/tipe/suivi", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        setErreur(r.status === 404 ? "sans_acces" : "indisponible");
        return;
      }
      const e = (await r.json()) as Etat;
      setEtat(e);
      auChargementRef.current?.(e);
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const geste = useCallback(
    async (corps: Record<string, unknown>) => {
      setErreur(null);
      const r = await apiFetch("/api/sis/tipe/suivi", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps),
      }).catch(() => null);
      if (!r?.ok) {
        const c = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
        setErreur(c?.error ?? "indisponible");
        return false;
      }
      await charger();
      return true;
    },
    [charger]
  );

  /** Le compte des messages d'une carte, tenu par son fil. */
  const compter = useCallback(
    (eleveId: string, n: number) => setEtat((e) => e && { ...e, cartes: e.cartes.map((x) => (x.eleveId === eleveId ? { ...x, messages: n } : x)) }),
    []
  );

  return { etat, erreur, charger, geste, compter };
}

export function TipeSuivi() {
  const t = useTranslations("sis");
  const [classe, setClasse] = useEtatDeLEcran("classe");
  const [ouverte, setOuverte] = useState<string | null>(null);
  const { etat, erreur, charger, geste, compter } = useSuiviTipe((e) => {
    if (e.vue === "eleve") setOuverte(e.cartes[0]?.eleveId ?? null);
  });

  const nomDeClasse = useMemo(() => new Map((etat?.classes ?? []).map((c) => [c.id, c.nom])), [etat]);
  const nomDeMatiere = useMemo(() => new Map((etat?.matieres ?? []).map((m) => [m.id, m.nom])), [etat]);

  if (erreur === "sans_acces" || (etat && !etat.vue)) return <p className="px-4 pt-4 text-sm text-muted-foreground">{t("tipe_vide")}</p>;
  if (!etat)
    return erreur ? (
      <p className="px-4 pt-4 text-sm text-muted-foreground">{t("indisponible")}</p>
    ) : (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );

  const cartes = etat.cartes.filter((c) => !classe || c.classeId === classe);
  const echeancesDe = (c: Carte) => etat.echeances.filter((e) => e.classeIds.includes(c.classeId));
  const prochaine = (c: Carte) => echeancesDe(c).find((e) => cloture(e) >= etat.maintenant) ?? null;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="hidden sm:block text-base font-semibold">
          {t("ecran_tipe_suivi")} <span className="text-xs font-normal tabular-nums text-muted-foreground">{etat.annee}</span>
        </h2>
        {etat.vue !== "eleve" && etat.classes.length > 1 && (
          <select
            value={classe}
            onChange={(e) => setClasse(e.target.value)}
            className="ms-auto rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="">{t("filtre_toutes_classes")}</option>
            {etat.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        )}
        {etat.vue !== "eleve" && <span className="text-xs tabular-nums text-muted-foreground">{cartes.length}</span>}
      </div>
      {erreur && erreur !== "sans_acces" && <p className="px-4 pt-2 text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {cartes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("tipe_suivi_vide")}</p>
        ) : (
          <div className={cn("grid grid-cols-1 gap-3", etat.vue !== "eleve" && "md:grid-cols-2 2xl:grid-cols-3")}>
            {cartes.map((c) => {
              const p = prochaine(c);
              const ouvert = ouverte === c.eleveId;
              return (
                <section key={c.eleveId} className={cn("rounded-md border border-border", ouvert && etat.vue !== "eleve" && "md:col-span-2 2xl:col-span-3")}>
                  <button
                    onClick={() => setOuverte(ouvert ? null : c.eleveId)}
                    className="w-full space-y-1 px-3 py-2 text-start hover:bg-muted/40"
                    aria-expanded={ouvert}
                  >
                    <div className="flex items-center gap-2">
                      <ChevronRight className={cn("w-4 h-4 shrink-0 text-muted-foreground transition-transform", ouvert && "rotate-90")} />
                      <span className="truncate text-sm font-semibold">
                        {c.nom} {c.prenom}
                      </span>
                      <span className="text-xs text-muted-foreground">{nomDeClasse.get(c.classeId)}</span>
                      {c.demande && (
                        <span
                          className="ms-auto inline-flex min-w-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 text-xs text-amber-700 dark:text-amber-300"
                          title={t("tipe_demande_aide")}
                        >
                          <ArrowLeftRight className="w-3 h-3 shrink-0" />
                          <span className="truncate">{c.demande.encadrant ?? nomDeMatiere.get(c.demande.matiereId)}</span>
                        </span>
                      )}
                      {c.pieces > 0 && (
                        <span className={cn("inline-flex items-center gap-0.5 text-xs tabular-nums text-muted-foreground", !c.demande && "ms-auto")} title={t("tipe_pieces")}>
                          <Paperclip className="w-3 h-3" />
                          {c.pieces}
                        </span>
                      )}
                      {c.messages > 0 && (
                        <span className={cn("inline-flex items-center gap-0.5 text-xs tabular-nums text-muted-foreground", !c.demande && !c.pieces && "ms-auto")} title={t("tipe_fil")}>
                          <MessageSquare className="w-3 h-3" />
                          {c.messages}
                        </span>
                      )}
                    </div>
                    <div className="ps-6 text-sm">{c.titre ?? <span className="text-muted-foreground">—</span>}</div>
                    <div className="ps-6 text-xs text-muted-foreground">
                      {c.matiereId ? `${nomDeMatiere.get(c.matiereId)} · ${c.encadrant ?? ""}` : t("tipe_sans_encadrant")}
                    </div>
                    {p && (
                      <div className="ps-6 text-xs tabular-nums">
                        <span className={cn("rounded px-1", p.sorte === "concours" ? "bg-primary/10 text-primary" : "bg-muted")}>{p.libelle}</span>{" "}
                        <span className="text-muted-foreground">
                          {court(p.finLe)} {p.heureFin.slice(0, 5)}
                        </span>
                      </div>
                    )}
                  </button>

                  {c.demande?.encadrantId && (etat.tranche || (etat.repond && c.demande.encadrantId === etat.moi)) && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
                      <span className="text-xs text-muted-foreground">
                        {t("tipe_demande_vers", { encadrant: c.demande.encadrant ?? "", matiere: nomDeMatiere.get(c.demande.matiereId) ?? "" })}
                      </span>
                      <button
                        onClick={() => geste({ geste: "trancher", demandeId: c.demande!.id, issue: "acceptee" })}
                        title={t("tipe_accepter_aide")}
                        className="ms-auto inline-flex items-center gap-1 rounded-md border border-primary px-2 py-1 text-xs text-primary hover:bg-primary/10"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {t("tipe_accepter")}
                      </button>
                      <button
                        onClick={() => geste({ geste: "trancher", demandeId: c.demande!.id, issue: "refusee" })}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                      >
                        <X className="w-3.5 h-3.5" />
                        {t("tipe_refuser")}
                      </button>
                    </div>
                  )}

                  {ouvert && (
                    <Detail
                      carte={c}
                      etat={etat}
                      echeances={echeancesDe(c)}
                      prochaine={p}
                      onGeste={geste}
                      onRecharge={charger}
                      onMessages={(n) => compter(c.eleveId, n)}
                      className="border-t border-border px-3 py-3"
                    />
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function Detail({
  carte,
  etat,
  echeances,
  prochaine,
  onGeste,
  onRecharge,
  onMessages,
  className,
}: {
  carte: Carte;
  etat: Etat;
  echeances: Echeance[];
  prochaine: Echeance | null;
  onGeste: (corps: Record<string, unknown>) => Promise<boolean>;
  onRecharge: () => Promise<void>;
  onMessages: (n: number) => void;
  className?: string;
}) {
  const t = useTranslations("sis");
  const client = useAuthStore((s) => s.client);
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const eleve = etat.vue === "eleve" && etat.ecrit;
  const [titre, setTitre] = useState(carte.titre ?? "");
  const [voulu, setVoulu] = useState("");
  const [pieces, setPieces] = useState<{ lmsId: string | null; pieces: Piece[] } | null>(etat.vue === "eleve" ? etat.pieces : null);
  const [depot, setDepot] = useState(false);
  const [refus, setRefus] = useState<RefusDeQuota | null>(null);
  const choix = useRef<HTMLInputElement>(null);

  // Le professeur demandé ne lit pas les pièces d'un élève qu'il n'encadre pas encore.
  const litLesPieces = etat.vue !== "encadrant" || carte.encadrantId === etat.moi;

  // Le fil relit quand son rappel change : celui-ci reste le même d'un rendu à l'autre.
  const auCompte = useRef(onMessages);
  auCompte.current = onMessages;
  const compter = useCallback((e: EtatDuFil) => auCompte.current(e.messages.filter((m) => !m.masque).length), []);

  const lirePieces = useCallback(async () => {
    const r = await apiFetch(`/api/sis/tipe/pieces?eleve=${encodeURIComponent(carte.eleveId)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (r?.ok) setPieces((await r.json()) as { lmsId: string | null; pieces: Piece[] });
  }, [carte.eleveId]);

  useEffect(() => {
    if (etat.vue !== "eleve" && litLesPieces) lirePieces();
  }, [etat.vue, litLesPieces, lirePieces]);

  const deposer = async (fichiers: FileList | File[] | null) => {
    if (!fichiers?.length || !client) return;
    setDepot(true);
    for (const f of Array.from(fichiers)) {
      try {
        const { blobId, type } = await client.uploadBlob(f);
        const r = await apiFetch("/api/sis/tipe/pieces", {
          method: "POST",
          headers: { ...getActiveAccountSlotHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ blobId, nom: f.name, type: type || f.type, taille: f.size }),
        });
        if (!r.ok) {
          setRefus(refusDeQuota(await r.json().catch(() => null)));
          break;
        }
        setRefus(null);
      } catch {
        break;
      }
    }
    setDepot(false);
    if (choix.current) choix.current.value = "";
    await lirePieces();
    await onRecharge();
  };

  const retirer = async (p: Piece) => {
    if (!(await demander({ title: t("retirer"), message: p.nom, confirmText: t("retirer"), variant: "destructive" }))) return;
    const r = await apiFetch(`/api/sis/tipe/pieces?piece=${encodeURIComponent(p.id)}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (r?.ok) {
      await lirePieces();
      await onRecharge();
    }
  };

  const telecharger = async (p: Piece) => {
    if (!client || !p.blobId || !pieces?.lmsId) return;
    const url = await client.fetchBlobAsObjectUrl(p.blobId, p.nom, p.type ?? "", pieces.lmsId);
    const a = document.createElement("a");
    a.href = url;
    a.download = p.nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const cleDe = (e: { personneId: string; matiereId: string }) => `${e.personneId}|${e.matiereId}`;
  const auChoix = (etat.choix?.encadrants ?? []).filter(
    (e) => !(e.personneId === carte.encadrantId && e.matiereId === carte.matiereId) && !(e.personneId === carte.demande?.encadrantId && e.matiereId === carte.demande.matiereId)
  );

  return (
    <div className={cn("space-y-4", className)}>
      <ConfirmDialog {...confirmation} />
      {eleve && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onGeste({ geste: "titre", titre });
          }}
          className="flex flex-wrap items-end gap-2"
        >
          <label className="flex-1 min-w-[12rem] space-y-1">
            <span className="text-xs text-muted-foreground">{t("tipe_titre")}</span>
            <input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={200} className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
          </label>
          <button type="submit" disabled={titre === (carte.titre ?? "")} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-60">
            {t("enregistrer")}
          </button>
        </form>
      )}

      {eleve && carte.demande && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-xs text-muted-foreground">{t("tipe_demande_aide")}</span>
          <span className="inline-flex min-w-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 text-xs text-amber-700 dark:text-amber-300">
            <ArrowLeftRight className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {carte.demande.encadrant} · {etat.matieres.find((m) => m.id === carte.demande?.matiereId)?.nom}
            </span>
          </span>
          <button
            onClick={async () => {
              if (await demander({ title: t("tipe_retirer_demande"), message: carte.demande?.encadrant ?? "", confirmText: t("retirer"), variant: "destructive" }))
                void onGeste({ geste: "retirer_demande" });
            }}
            className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
          >
            {t("tipe_retirer_demande")}
          </button>
        </div>
      )}

      {eleve && etat.choix && (
        etat.choix.ouvert ? (
          auChoix.length > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 space-y-1 sm:flex-none">
                <span className="text-xs text-muted-foreground">
                  {t("tipe_choisir_encadrant")}
                  {etat.choix.jusquA && <span className="tabular-nums"> · {t("tipe_jusqua", { quand: quand(etat.choix.jusquA) })}</span>}
                </span>
                <select value={voulu} onChange={(e) => setVoulu(e.target.value)} className="block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm">
                  <option value="">—</option>
                  {etat.matieres.map((m) => {
                    const siens = auChoix.filter((e) => e.matiereId === m.id);
                    return (
                      siens.length > 0 && (
                        <optgroup key={m.id} label={m.nom}>
                          {siens.map((e) => (
                            <option key={cleDe(e)} value={cleDe(e)}>
                              {e.nom} {e.prenom} ({e.eleves})
                            </option>
                          ))}
                        </optgroup>
                      )
                    );
                  })}
                </select>
              </label>
              <button
                disabled={!voulu}
                onClick={async () => {
                  const [encadrantId, matiereId] = voulu.split("|");
                  if (await onGeste({ geste: "demander", encadrantId, matiereId })) setVoulu("");
                }}
                className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
              >
                {t("tipe_demander")}
              </button>
            </div>
          )
        ) : (
          etat.choix.jusquA && <p className="text-xs tabular-nums text-muted-foreground">{t("tipe_choix_ferme", { quand: quand(etat.choix.jusquA) })}</p>
        )
      )}

      {echeances.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs font-medium text-muted-foreground">{t("tipe_echeances")}</h3>
          <ul className="space-y-2 text-sm">
            {echeances.map((e) => {
              const passee = cloture(e) < etat.maintenant;
              return (
                <li key={e.id} className={cn("flex flex-wrap items-baseline gap-x-2", passee && "text-muted-foreground", e.id === prochaine?.id && "font-medium")}>
                  <span className={cn("rounded px-1", e.sorte === "concours" ? "bg-primary/10 text-primary" : "bg-muted")}>{e.libelle}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {court(e.debutLe)} {e.heureDebut.slice(0, 5)} → {court(e.finLe)} {e.heureFin.slice(0, 5)}
                  </span>
                  {e.sorte === "concours" && <span className="text-xs text-muted-foreground">{t("sorte_concours")}</span>}
                  {e.description && (
                    <div className="mt-1 w-full ps-2 font-normal">
                      <TexteDeMessage texte={e.description} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {litLesPieces && (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">{t("tipe_pieces")}</h3>
            {eleve && (
              <>
                <input ref={choix} type="file" multiple className="hidden" onChange={(e) => deposer(e.target.files)} />
                <button
                  onClick={() => choix.current?.click()}
                  disabled={depot}
                  className="ms-auto inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-60"
                >
                  {depot ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  {t("ajouter")}
                </button>
                <DepuisFichiers formats={[...FORMATS_D_IMPORT]} onFichier={(f) => void deposer([f])} disabled={depot} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-60" />
              </>
            )}
          </div>
          {refus && <p className="text-xs text-red-500">{t("tipe_quota_depasse")}</p>}
          {!pieces ? (
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          ) : pieces.pieces.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {pieces.pieces.map((p) => (
                <li key={p.id} className="flex items-center gap-2 px-2 py-1.5 text-sm">
                  <Paperclip className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{p.nom}</span>
                  {p.taille !== null && <span className="text-xs tabular-nums text-muted-foreground">{formatFileSize(p.taille)}</span>}
                  {client && p.blobId && pieces.lmsId && estUnPdf(p) && (
                    <OeilPdf taille="xs" titre={p.nom.replace(/\.pdf$/i, "")} cle={`tipe:${p.id}`} nomDuFichier={p.nom} charger={() => client.fetchBlob(p.blobId as string, p.nom, p.type ?? "application/pdf", pieces.lmsId as string)} />
                  )}
                  <button onClick={() => telecharger(p)} disabled={!p.blobId} title={t("telecharger")} aria-label={t("telecharger")} className="rounded p-1 hover:bg-muted disabled:opacity-40">
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  {eleve && (
                    <button onClick={() => retirer(p)} title={t("retirer")} aria-label={t("retirer")} className="rounded p-1 text-muted-foreground hover:bg-muted">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {litLesPieces && etat.vue !== "direction" && (
        <div className="space-y-1">
          <h3 className="text-xs font-medium text-muted-foreground">{t("tipe_fil")}</h3>
          <Fil adresse={`/api/sis/tipe/fil?eleve=${encodeURIComponent(carte.eleveId)}`} onChange={compter} />
        </div>
      )}
    </div>
  );
}
