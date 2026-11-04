"use client";

import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { BoutonScanner } from "@/components/scan/bouton-scanner";
import { imageBlobUrl } from "@/lib/file-preview";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { entreeManquante } from "@/lib/lms/cahier-regles";
import { useLocale, useTranslations } from "next-intl";
import { FileText, Loader2, Paperclip, Pencil, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { ImagePreviewModal } from "@/components/files/image-preview-modal";
import { FilePreviewModal } from "@/components/files/file-preview-modal";
import { LecturePdf, estUnPdf } from "@/components/lms/lecture-pdf";
import { cn, formatFileSize } from "@/lib/utils";
import { donneesDuRefus, refusDeQuota, type RefusDeQuota } from "@/lib/quota/refus";
import { Superposition } from "@/components/sis/superposition";
import { TexteDeMessage } from "@/components/fils/texte";
import { convertir, EditeurDeTexte, enMarkdown, type ModeDeTexte } from "@/components/lms/editeur-de-texte";
import { ChampDeNotions, type Notion } from "@/components/lms/champ-de-notions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

/**
 * **Le cahier de textes d'un cours** (chantier 0.25, lots 2 et 3) — une frise,
 * la séance la plus récente en tête : ce qui a été fait, ce qui est donné et
 * pour quand. Une séance passée sans entrée se voit : c'est ce que la
 * direction contrôle.
 *
 * Le professeur écrit les séances qu'il tient, en texte riche ou en Markdown
 * (l'éditeur de la planche) ; l'entrée s'enregistre au fil de la saisie,
 * visible aussitôt, toujours modifiable (Sadik, 1ᵉʳ oct.). La direction lit.
 */
export interface Piece {
  id: string;
  nom: string;
  type: string | null;
  blobId: string | null;
}

interface Entree {
  pieces: Piece[];
  /** Le mode du *Travail* ; le contenu est fait de notions (0.25.1). */
  mode: ModeDeTexte;
  notions: Notion[];
  travail: string;
  travailPour: string | null;
  modifieeLe: string;
}

interface Seance {
  id: string;
  type: string;
  /** Heures murales, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  fin: string;
  groupe: string | null;
  ecrire: boolean;
  echeance: string | null;
  entree: Entree | null;
}

interface Cahier {
  /** Le compte des fichiers, où le navigateur lit les pièces. */
  lmsId: string | null;
  maintenant: string;
  compte: { passees: number; sansEntree: number };
  /** Avant elle, aucune entrée ne manque (0107). */
  miseEnService: string | null;
  seances: Seance[];
}

/** Ce que la frise montre de l'avenir : une semaine, pour préparer. */
const JOURS_A_VENIR = 7;

/** Un jour mural, avancé de n jours — en UTC, la seule zone qu'aucune base n'a fausse. */
function plusJours(jour: string, n: number): string {
  const d = new Date(Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7) - 1, +jour.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

function jourEnMots(jour: string, locale: string): string {
  const d = new Date(Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7) - 1, +jour.slice(8, 10)));
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" }).format(d);
}

export function LmsCahier({ classeId, matiereId }: { classeId: string; matiereId: string }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const [cahier, setCahier] = useState<Cahier | null>(null);
  const [erreur, setErreur] = useState(false);
  const [ouverte, setOuverte] = useState<Seance | null>(null);
  // `?seance=` : une tâche de *Mes tâches* ouvre l'entrée de sa séance (0.29).
  const depuis = useDepuisLaListe();
  const seanceDemandee = depuis.parametre("seance");
  const demandeeOuverte = useRef<string | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/lms/cahier?classe=${encodeURIComponent(classeId)}&matiere=${encodeURIComponent(matiereId)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(true);
    setCahier((await r.json()) as Cahier);
    setErreur(false);
  }, [classeId, matiereId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  useEffect(() => {
    if (!cahier || !seanceDemandee || demandeeOuverte.current === seanceDemandee) return;
    demandeeOuverte.current = seanceDemandee;
    const s = cahier.seances.find((x) => x.id === seanceDemandee);
    if (s?.ecrire) setOuverte(s);
  }, [cahier, seanceDemandee]);

  if (!cahier)
    return <div className="py-10 text-center">{erreur ? <button type="button" onClick={() => void charger()} className="text-sm underline">{t("reessayer")}</button> : <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}</div>;

  const aujourdhui = cahier.maintenant.slice(0, 10);
  const borne = plusJours(aujourdhui, JOURS_A_VENIR);
  const maintenant = cahier.maintenant.replace("T", " ");
  const visibles = cahier.seances.filter((s) => s.debut.slice(0, 10) <= borne);

  return (
    <div className="space-y-4">
      <p className="flex gap-4 text-sm tabular-nums text-muted-foreground">
        <span>{t("cahier_seances", { n: cahier.compte.passees })}</span>
        <span className={cn(cahier.compte.sansEntree > 0 && "font-medium text-destructive")}>{t("cahier_sans_entree", { n: cahier.compte.sansEntree })}</span>
      </p>
      {visibles.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("cahier_vide")}</p>
      ) : (
        <ol className="relative space-y-4 border-l border-border pl-5">
          {visibles.map((s) => {
            const avenir = s.debut.slice(0, 16) > maintenant;
            const manque = !avenir && entreeManquante(s, maintenant, cahier.miseEnService);
            return (
              <li key={s.id} className="relative">
                <span
                  className={cn(
                    "absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full border-2",
                    s.entree ? "border-primary bg-primary" : manque ? "border-destructive bg-background" : "border-border bg-background"
                  )}
                />
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-semibold capitalize">{jourEnMots(s.debut, locale)}</span>
                  <span className="tabular-nums text-muted-foreground">{`${s.debut.slice(11, 16)}–${s.fin.slice(11, 16)}`}</span>
                  {s.type === "tp" && <span className="rounded bg-muted px-1.5 text-xs">{s.groupe ? `TP · ${s.groupe}` : "TP"}</span>}
                  {s.ecrire && (
                    <button type="button" onClick={() => setOuverte(s)} title={t("cahier_ecrire")} className="ml-auto rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {s.entree ? (
                  <div className={cn("mt-1 space-y-2", avenir && "opacity-80")}>
                    {s.entree.notions.length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-5">
                        {s.entree.notions.map((n, i) => (
                          <li key={i} className={cn(n.genre === "titre" && "font-medium")}>
                            <TexteDeMessage texte={n.texte} />
                          </li>
                        ))}
                      </ul>
                    )}
                    {s.entree.travail && (
                      <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
                        <p className="mb-1 text-xs font-medium text-muted-foreground">
                          {t("cahier_travail")}
                          {s.entree.travailPour && <span className="ml-1 tabular-nums">· {t("cahier_pour", { jour: jourEnMots(s.entree.travailPour, locale) })}</span>}
                        </p>
                        <TexteDeMessage texte={enMarkdown(s.entree.mode, s.entree.travail)} />
                      </div>
                    )}
                    {s.entree.pieces.length > 0 && <Pieces pieces={s.entree.pieces} lmsId={cahier.lmsId} />}
                  </div>
                ) : (
                  manque && <p className="mt-0.5 text-xs text-destructive">{t("cahier_manque")}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {ouverte && (
        <EntreeDuCahier
          seance={ouverte}
          classeId={classeId}
          matiereId={matiereId}
          onFerme={() => {
            const demandee = ouverte.id === seanceDemandee;
            setOuverte(null);
            if (demandee) depuis.revenir();
            else void charger();
          }}
        />
      )}
    </div>
  );
}

/** L'entrée d'une séance, en fenêtre : enregistrée au fil de la saisie, et à la fermeture. */
function EntreeDuCahier({ seance, classeId, matiereId, onFerme }: { seance: Seance; classeId: string; matiereId: string; onFerme: () => void }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const [mode, setMode] = useState<ModeDeTexte>(seance.entree?.mode ?? "riche");
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const [notions, setNotions] = useState<Notion[]>(seance.entree?.notions ?? []);
  const [travail, setTravail] = useState(seance.entree?.travail ?? "");
  const [pour, setPour] = useState(seance.entree?.travailPour ?? seance.echeance ?? "");
  const [etat, setEtat] = useState<"enregistree" | "a_enregistrer" | "enregistrement" | "echec">("enregistree");
  const [refus, setRefus] = useState<RefusDeQuota | null>(null);
  const client = useAuthStore((s) => s.client);
  const [pieces, setPieces] = useState<Piece[]>(seance.entree?.pieces ?? []);
  const [depot, setDepot] = useState(false);
  const choix = useRef<HTMLInputElement>(null);

  /**
   * **Une pièce part aussitôt** : déposée dans le compte de qui écrit, puis
   * rangée par la route dans son dossier. Au téléphone, le sélecteur propose
   * l'appareil photo — le manuscrit se photographie (Sadik, 1ᵉʳ oct.).
   */
  const deposer = async (fichiers: FileList | File[] | null) => {
    if (!fichiers?.length || !client) return;
    setDepot(true);
    for (const f of Array.from(fichiers)) {
      try {
        const { blobId, type } = await client.uploadBlob(f);
        const r = await apiFetch(`/api/lms/cahier/${seance.id}/pieces`, {
          method: "POST",
          headers: { ...getActiveAccountSlotHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ blobId, nom: f.name, type: type || f.type })
        });
        if (!r.ok) {
          setRefus(refusDeQuota(await r.json().catch(() => null)));
          throw new Error(String(r.status));
        }
        setRefus(null);
        const { id } = (await r.json()) as { id: string };
        setPieces((p) => [...p, { id, nom: f.name, type: type || f.type, blobId: null }]);
      } catch {
        setEtat("echec");
      }
    }
    setDepot(false);
  };

  const retirer = async (piece: Piece) => {
    if (!(await demander({ title: t("retirer"), message: piece.nom, confirmText: t("retirer"), variant: "destructive" }))) return;
    const r = await apiFetch(`/api/lms/cahier/${seance.id}/pieces?piece=${encodeURIComponent(piece.id)}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (r?.ok) setPieces((p) => p.filter((x) => x.id !== piece.id));
  };
  // La version affichée par les éditeurs : changer de mode les remonte.
  const [version, setVersion] = useState(0);
  const dernier = useRef({ mode, notions, travail, pour });
  dernier.current = { mode, notions, travail, pour };

  const enregistrer = useCallback(async () => {
    setEtat("enregistrement");
    const e = dernier.current;
    const r = await apiFetch(`/api/lms/cahier/${seance.id}`, {
      method: "PUT",
      headers: { ...getActiveAccountSlotHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ mode: e.mode, notions: e.notions, travail: e.travail, travailPour: e.pour || null })
    }).catch(() => null);
    // Une frappe pendant l'envoi reste à enregistrer : on ne la marque pas faite.
    const rattrape = dernier.current !== e && JSON.stringify(dernier.current) !== JSON.stringify(e);
    setEtat(!r?.ok ? "echec" : rattrape ? "a_enregistrer" : "enregistree");
    return !!r?.ok;
  }, [seance.id]);

  // Un brouillon s'enregistre seul, une seconde et demie après la dernière frappe.
  useEffect(() => {
    if (etat !== "a_enregistrer") return;
    const minuterie = setTimeout(() => void enregistrer(), 1500);
    return () => clearTimeout(minuterie);
  }, [etat, notions, travail, pour, mode, enregistrer]);

  const change = () => setEtat("a_enregistrer");

  const changerDeMode = (voulu: ModeDeTexte) => {
    if (voulu === mode) return;
    const w = convertir(travail, voulu);
    if (!w.fidele && !window.confirm(t("planche_vers_riche"))) return;
    setTravail(w.source);
    setMode(voulu);
    setVersion((v) => v + 1);
    change();
  };

  const fermer = async () => {
    if (etat === "a_enregistrer" || etat === "echec") await enregistrer();
    onFerme();
  };

  return (
    <Superposition>
      <ConfirmDialog {...confirmation} />
      <div role="dialog" aria-modal="true" className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-lg border border-border bg-background shadow-lg">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold capitalize">{`${jourEnMots(seance.debut, locale)} · ${seance.debut.slice(11, 16)}–${seance.fin.slice(11, 16)}`}</h2>
            {seance.type === "tp" && <p className="text-xs text-muted-foreground">{seance.groupe ? `TP · ${seance.groupe}` : "TP"}</p>}
          </div>
          <span className="text-xs text-muted-foreground">
            {etat === "enregistrement" ? t("planche_enregistrement") : etat === "enregistree" ? t("planche_enregistree") : etat === "echec" ? (refus ? t("erreur_quota_depasse", donneesDuRefus(refus, formatFileSize)) : t("cahier_echec")) : ""}
          </span>
          <button type="button" onClick={() => void fermer()} title={t("fermer")} className="rounded p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          <section className="space-y-1">
            <h3 className="text-xs font-medium text-muted-foreground">{t("cahier_contenu")}</h3>
            <ChampDeNotions classeId={classeId} matiereId={matiereId} notions={notions} onChange={(n) => { setNotions(n); change(); }} />
          </section>
          <section className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">{t("cahier_travail")}</h3>
              <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-xs">
                {(["riche", "markdown"] as ModeDeTexte[]).map((m) => (
                  <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => changerDeMode(m)} className={cn("rounded px-2 py-0.5", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                    {t(`planche_mode_${m}`)}
                  </button>
                ))}
              </div>
              <label className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                {t("cahier_pour_champ")}
                <input type="date" value={pour} onChange={(e) => { setPour(e.target.value); change(); }} className="rounded border border-border bg-background px-1.5 py-0.5 text-xs text-foreground" />
              </label>
            </div>
            <EditeurDeTexte key={`t-${version}`} mode={mode} source={travail} onChange={(v) => { setTravail(v); change(); }} />
          </section>
          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">{t("cahier_pieces")}</h3>
              <input ref={choix} type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={(e) => { void deposer(e.target.files); e.target.value = ""; }} />
              <div className="ml-auto flex items-center gap-2">
                <DepuisFichiers formats={["pdf", "png", "jpg", "jpeg", "webp", "gif", "svg"]} onFichier={(f) => void deposer([f])} disabled={depot || !client} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-50" />
                <BoutonScanner onFichier={(f) => void deposer([f])} className="h-auto px-2.5 py-1 text-xs" />
                <button type="button" onClick={() => choix.current?.click()} disabled={depot || !client} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-50">
                  {depot ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />}
                  {t("cahier_ajouter_piece")}
                </button>
              </div>
            </div>
            {pieces.length > 0 && (
              <ul className="space-y-1">
                {pieces.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1 text-xs">
                    <FileText className="h-3.5 w-3.5 flex-none text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{p.nom}</span>
                    <button type="button" onClick={() => void retirer(p)} title={t("retirer")} className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </Superposition>
  );
}

const estImage = (p: Piece) => !!p.type?.startsWith("image/");

/**
 * **Les pièces d'une entrée** — les photos en vignettes, les PDF en
 * étiquettes ; un geste les ouvre. Lues dans Files au nom du lecteur.
 */
export function Pieces({ pieces, lmsId }: { pieces: Piece[]; lmsId: string | null }) {
  const client = useAuthStore((s) => s.client);
  const [vignettes, setVignettes] = useState<Record<string, string>>({});
  const [ouverte, setOuverte] = useState<Piece | null>(null);

  useEffect(() => {
    if (!client || !lmsId) return;
    let vivant = true;
    const urls: string[] = [];
    void (async () => {
      for (const p of pieces.filter((x) => estImage(x) && x.blobId)) {
        const url = await client
          .fetchBlob(p.blobId as string, p.nom, p.type ?? "", lmsId)
          .then((b) => imageBlobUrl(b, p.type ?? undefined))
          .catch(() => null);
        if (!url) continue;
        urls.push(url);
        if (vivant) setVignettes((v) => ({ ...v, [p.id]: url }));
      }
    })();
    return () => {
      vivant = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [client, lmsId, pieces]);

  return (
    <div className="flex flex-wrap gap-2">
      {pieces.map((p) =>
        estImage(p) ? (
          <button key={p.id} type="button" onClick={() => setOuverte(p)} title={p.nom} className="h-20 w-20 overflow-hidden rounded-md border border-border bg-muted">
            {vignettes[p.id] && <img src={vignettes[p.id]} alt={p.nom} className="h-full w-full object-cover" />}
          </button>
        ) : (
          <button key={p.id} type="button" onClick={() => setOuverte(p)} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
            <FileText className="h-3.5 w-3.5 flex-none" />
            <span className="truncate">{p.nom}</span>
          </button>
        )
      )}
      {ouverte && client && lmsId && ouverte.blobId &&
        (estImage(ouverte) ? (
          <ImagePreviewModal
            name={ouverte.nom}
            onClose={() => setOuverte(null)}
            onDownload={async () => client.downloadBlob(ouverte.blobId as string, ouverte.nom, ouverte.type ?? "", lmsId)}
            getImageUrl={async () => client.fetchBlobAsObjectUrl(ouverte.blobId as string, ouverte.nom, ouverte.type ?? "", lmsId)}
          />
        ) : estUnPdf(ouverte) ? (
          // Un PDF se lit dans la liseuse du LMS (0.37), par-dessus le cahier.
          <LecturePdf
            parDessus
            titre={ouverte.nom.replace(/\.pdf$/i, "")}
            cle={`piece:${ouverte.id}`}
            charger={() => client.fetchBlob(ouverte.blobId as string, ouverte.nom, ouverte.type || "application/pdf", lmsId)}
            telecharger={async () => void (await client.downloadBlob(ouverte.blobId as string, ouverte.nom, ouverte.type || "application/pdf", lmsId))}
            onRetour={() => setOuverte(null)}
          />
        ) : (
          <FilePreviewModal
            name={ouverte.nom}
            cle={ouverte.blobId ?? undefined}
            onClose={() => setOuverte(null)}
            onDownload={() => client.downloadBlob(ouverte.blobId as string, ouverte.nom, ouverte.type ?? "", lmsId)}
            getFileContent={async () => ({
              blob: await client.fetchBlob(ouverte.blobId as string, ouverte.nom, ouverte.type ?? "", lmsId),
              contentType: ouverte.type || "application/octet-stream",
            })}
          />
        ))}
    </div>
  );
}
