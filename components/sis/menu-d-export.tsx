"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Download, ExternalLink, Folder, FolderInput, HardDrive, Loader2, X } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { usePolicyStore } from "@/stores/policy-store";
import { getUniqueName } from "@/stores/file-store";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { canWopiOpen, useWopiStatus } from "@/hooks/use-wopi-status";
import { WopiEditor } from "@/components/files/wopi-editor";
import type { FileNode } from "@/lib/jmap/types";

/**
 * **Le menu d'un export** (chantier 0.04.11, Sadik, 17 nov. 2026) — ce que
 * devient le fichier exporté :
 *
 * - *Télécharger* : sur le disque, comme le navigateur est réglé ;
 * - *Enregistrer dans Fichiers* : dans un dossier qu'on choisit ;
 * - *Ouvrir dans OnlyOffice* : enregistré d'abord, puis ouvert par-dessus
 *   l'écran.
 *
 * Le fichier vient de l'appelant (`obtenir`), avec le nom que la route
 * propose ; on le retouche avant d'enregistrer.
 */
export type ObtenuDExport = { blob: Blob; nom: string } | "rien" | "echec";

type Etat = { phase: "repos" } | { phase: "en_cours" } | { phase: "rien" | "echec" | "enregistre"; nom?: string };
type Destination = { pour: "fichiers" | "ouvrir"; blob: Blob; nom: string };

export function MenuDExport({ obtenir, desactive = false, aide }: { obtenir: () => Promise<ObtenuDExport>; desactive?: boolean; aide?: string }) {
  const t = useTranslations("sis");
  const filesEnabled = usePolicyStore((s) => s.isFeatureEnabled("filesEnabled"));
  const wopi = useWopiStatus(filesEnabled);
  const client = useAuthStore((s) => s.client);
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState<Etat>({ phase: "repos" });
  const [destination, setDestination] = useState<Destination | null>(null);
  const [edite, setEdite] = useState<FileNode | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const ouvrable = canWopiOpen(wopi, "export.xlsx");

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => {
      if (menu.current && !menu.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [ouvert]);

  const prendre = async (): Promise<{ blob: Blob; nom: string } | null> => {
    setOuvert(false);
    setEtat({ phase: "en_cours" });
    const r = await obtenir().catch(() => "echec" as const);
    if (r === "rien" || r === "echec") {
      setEtat({ phase: r });
      return null;
    }
    setEtat({ phase: "repos" });
    return r;
  };

  const telecharger = async () => {
    const r = await prendre();
    if (!r) return;
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.nom;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const versFichiers = async (pour: Destination["pour"]) => {
    const r = await prendre();
    if (r) setDestination({ pour, ...r });
  };

  const entree = "flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-muted disabled:opacity-50";

  return (
    <div ref={menu} className="relative flex items-center gap-2">
      {etat.phase === "rien" && <span className="text-xs text-muted-foreground">{t("releves_export_rien")}</span>}
      {etat.phase === "echec" && <span role="alert" className="text-xs text-destructive">{t("erreur_indisponible")}</span>}
      {etat.phase === "enregistre" && <span className="text-xs text-muted-foreground">{t("export_enregistre", { nom: etat.nom ?? "" })}</span>}
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        disabled={desactive || etat.phase === "en_cours"}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        title={aide ?? t("releves_exporter_aide")}
        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-50"
      >
        {etat.phase === "en_cours" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
        {t("releves_exporter")}
        <ChevronDown className="h-3 w-3" />
      </button>
      {ouvert && (
        <div role="menu" className="absolute end-0 top-full z-40 mt-1 w-64 overflow-hidden rounded-md border border-border bg-background py-1 shadow-lg">
          <button type="button" role="menuitem" onClick={() => void telecharger()} className={entree}>
            <HardDrive className="h-4 w-4 text-muted-foreground" />
            {t("export_telecharger")}
          </button>
          {filesEnabled && client && (
            <button type="button" role="menuitem" onClick={() => void versFichiers("fichiers")} className={entree}>
              <FolderInput className="h-4 w-4 text-muted-foreground" />
              {t("export_dans_fichiers")}
            </button>
          )}
          {filesEnabled && client && ouvrable && (
            <button type="button" role="menuitem" onClick={() => void versFichiers("ouvrir")} className={entree}>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
              {t("export_ouvrir_onlyoffice")}
            </button>
          )}
        </div>
      )}
      {destination && (
        <EnregistrerDansFichiers
          destination={destination}
          onFerme={() => setDestination(null)}
          onEnregistre={(noeud) => {
            const pour = destination.pour;
            setDestination(null);
            if (pour === "ouvrir") setEdite(noeud);
            else setEtat({ phase: "enregistre", nom: noeud.name });
          }}
        />
      )}
      {edite && client && (
        <WopiEditor target={{ kind: "file", id: edite.id, name: edite.name }} accountId={client.getFilesAccountId()} onClose={() => setEdite(null)} />
      )}
    </div>
  );
}

/** **Où enregistrer** : les dossiers de son espace, un à un ; le nom, retouchable. */
function EnregistrerDansFichiers({ destination, onFerme, onEnregistre }: { destination: Destination; onFerme: () => void; onEnregistre: (noeud: FileNode) => void }) {
  const t = useTranslations("sis");
  const client = useAuthStore((s) => s.client);
  const ref = useFocusTrap({ isActive: true, onEscape: onFerme, restoreFocus: true });
  const [noeuds, setNoeuds] = useState<FileNode[] | null>(null);
  const [chemin, setChemin] = useState<FileNode[]>([]);
  const [nom, setNom] = useState(destination.nom);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(false);
  const ici = chemin.at(-1)?.id ?? null;

  useEffect(() => {
    let vivant = true;
    client
      ?.listAllFileNodes()
      .then((n) => vivant && setNoeuds(n))
      .catch(() => vivant && setErreur(true));
    return () => {
      vivant = false;
    };
  }, [client]);

  // Un dossier n'a pas de contenu : c'est ce qui le distingue d'un fichier.
  const dossiers = (noeuds ?? []).filter((n) => n.blobId == null && (n.parentId ?? null) === ici && !n.name.startsWith(".")).sort((a, b) => a.name.localeCompare(b.name, "fr"));

  const enregistrer = async () => {
    if (!client || !nom.trim()) return;
    setEnCours(true);
    setErreur(false);
    try {
      const voulu = /\.xlsx$/i.test(nom.trim()) ? nom.trim() : `${nom.trim()}.xlsx`;
      const voisins = new Set((noeuds ?? []).filter((n) => (n.parentId ?? null) === ici).map((n) => n.name));
      const libre = getUniqueName(voulu, voisins);
      const fichier = new File([destination.blob], libre, { type: destination.blob.type });
      const { blobId, type } = await client.uploadBlob(fichier);
      onEnregistre(await client.createFileNode(libre, blobId, type || fichier.type, fichier.size, ici));
    } catch {
      setErreur(true);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div ref={ref} role="dialog" aria-modal="true" aria-label={t("export_dans_fichiers")} className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-lg border border-border bg-background shadow-xl">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{destination.pour === "ouvrir" ? t("export_ouvrir_onlyoffice") : t("export_dans_fichiers")}</h2>
          <button type="button" onClick={onFerme} aria-label={t("fermer")} className="rounded-md p-1.5 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="flex flex-wrap items-center gap-1 px-4 pt-3 text-sm">
          <button type="button" onClick={() => setChemin([])} className="rounded px-1 hover:bg-muted">
            {t("export_mes_fichiers")}
          </button>
          {chemin.map((d, i) => (
            <span key={d.id} className="inline-flex items-center gap-1">
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <button type="button" onClick={() => setChemin(chemin.slice(0, i + 1))} className="rounded px-1 hover:bg-muted">
                {d.name}
              </button>
            </span>
          ))}
        </nav>
        <ul className="m-4 min-h-24 flex-1 overflow-y-auto rounded-md border border-border">
          {noeuds === null && !erreur ? (
            <li className="p-3">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </li>
          ) : (
            dossiers.map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => setChemin([...chemin, d])} className="flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-muted">
                  <Folder className="h-4 w-4 text-muted-foreground" />
                  {d.name}
                </button>
              </li>
            ))
          )}
        </ul>
        <label className="space-y-0.5 px-4">
          <span className="block text-xs text-muted-foreground">{t("export_nom")}</span>
          <input value={nom} onChange={(e) => setNom(e.target.value)} className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
        </label>
        {erreur && (
          <p role="alert" className="px-4 pt-2 text-sm text-destructive">
            {t("erreur_indisponible")}
          </p>
        )}
        <div className="flex items-center justify-end gap-3 p-4">
          <button type="button" onClick={onFerme} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button type="button" onClick={() => void enregistrer()} disabled={enCours || !nom.trim() || !client} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            {enCours && <Loader2 className="h-4 w-4 animate-spin" />}
            {destination.pour === "ouvrir" ? t("export_enregistrer_et_ouvrir") : t("export_enregistrer_ici")}
          </button>
        </div>
      </div>
    </div>
  );
}
