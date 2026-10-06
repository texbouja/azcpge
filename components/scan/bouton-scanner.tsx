"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2, Plus, ScanLine, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { borner, filtrer, FILTRES, FORMAT, QUALITE, type Filtre } from "@/lib/scan/filtres";
import { cn } from "@/lib/utils";
import type { CornerEditor, CornerPoints } from "scanic";

/**
 * **Le scanner** (chantier 0.27) — à côté de *Joindre*, sur téléphone et
 * tablette seulement (un doigt, pas de souris).
 *
 * L'appareil photo natif, puis sur l'appareil : les bords détectés et
 * ajustables, la page redressée, un filtre (*texte* par défaut). Les pages
 * partent au serveur, qui rend un PDF (Typst) ; ce PDF arrive à l'écran hôte
 * comme un fichier joint (`onFichier`).
 *
 * scanic et son WebAssembly ne se chargent qu'au toucher du bouton : la page
 * hôte n'en paie rien.
 */
interface Page {
  id: string;
  /** La page redressée, avant filtre — on y revient quand le filtre change. */
  redressee: HTMLCanvasElement;
  filtre: Filtre;
  apercu: string;
}

const tactile = "(pointer: coarse) and (hover: none)";

/** Le choix *Recadrer*, gardé sur l'appareil : une commodité, rien de plus. */
const CLE_AJUSTER = "azcpge.scan.ajuster";
function lireAjuster(): boolean {
  try {
    return window.localStorage.getItem(CLE_AJUSTER) === "1";
  } catch {
    return false;
  }
}

/** La photo, ramenée à une taille que le téléphone traite sans peine. */
async function chargerLaPhoto(fichier: File): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  const { largeur, hauteur } = borner(image.width, image.height, 2400);
  const toile = document.createElement("canvas");
  toile.width = largeur;
  toile.height = hauteur;
  toile.getContext("2d")!.drawImage(image, 0, 0, largeur, hauteur);
  image.close();
  return toile;
}

/**
 * Ce qu'on rogne de chaque bord après le redressement : les coins détectés
 * débordent d'un rien sur la table, et le filtre texte en ferait un cadre noir.
 */
const ROGNE = 0.015;

/** La page redressée, rognée, filtrée. */
function appliquer(redressee: HTMLCanvasElement, filtre: Filtre): HTMLCanvasElement {
  const dx = Math.round(redressee.width * ROGNE), dy = Math.round(redressee.height * ROGNE);
  const sl = redressee.width - 2 * dx, sh = redressee.height - 2 * dy;
  const { largeur, hauteur } = borner(sl, sh);
  const toile = document.createElement("canvas");
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext("2d")!;
  ctx.drawImage(redressee, dx, dy, sl, sh, 0, 0, largeur, hauteur);
  const pixels = ctx.getImageData(0, 0, largeur, hauteur);
  filtrer(pixels, filtre);
  ctx.putImageData(pixels, 0, 0);
  return toile;
}

const encoder = (toile: HTMLCanvasElement, filtre: Filtre) =>
  new Promise<Blob>((ok, ko) => toile.toBlob((b) => (b ? ok(b) : ko(new Error("toBlob"))), FORMAT[filtre], QUALITE[filtre]));

export function BoutonScanner({
  onFichier,
  className,
  nomPropose,
}: {
  onFichier: (fichier: File) => void;
  className?: string;
  /** Le nom proposé au PDF, que l'on corrige avant de terminer (0.22.9) : `scan-01.pdf`. */
  nomPropose?: string;
}) {
  const t = useTranslations("scan");
  const [nom, setNom] = useState("");
  const estTactile = useMediaQuery(tactile);
  const entree = useRef<HTMLInputElement>(null);
  const hote = useRef<HTMLDivElement>(null);
  const editeur = useRef<CornerEditor | null>(null);
  const [ouvert, setOuvert] = useState(false);
  // À chaque scan, le nom proposé repart : le précédent a pu être pris.
  useEffect(() => {
    if (ouvert) setNom(nomPropose ?? "");
  }, [ouvert, nomPropose]);

  const [cadrage, setCadrage] = useState<HTMLCanvasElement | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [choisie, setChoisie] = useState(0);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [pagesMax, setPagesMax] = useState(5);
  // **Recadrer** : chaque page du PDF prend la hauteur de sa capture, au lieu d'une A4.
  const [ajuster, setAjuster] = useState(false);
  useEffect(() => setAjuster(lireAjuster()), []);
  const changerAjuster = (oui: boolean) => {
    setAjuster(oui);
    try {
      window.localStorage.setItem(CLE_AJUSTER, oui ? "1" : "0");
    } catch {
      /* stockage inaccessible : le choix vaut pour ce scan */
    }
  };

  useEffect(() => {
    if (!ouvert) return;
    void apiFetch("/api/scan", { headers: getActiveAccountSlotHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { pagesMax?: number } | null) => d?.pagesMax && setPagesMax(d.pagesMax))
      .catch(() => undefined);
  }, [ouvert]);

  // Le cadrage : détection des bords, puis l'éditeur de coins de scanic.
  useEffect(() => {
    if (!cadrage || !hote.current) return;
    let fini = false;
    void (async () => {
      const { scanDocument, createCornerEditor, extractDocument } = await import("scanic");
      const trouve = await scanDocument(cadrage, { mode: "detect", maxProcessingDimension: 800 }).catch(() => null);
      if (fini || !hote.current) return;
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim() || "#3b82f6";
      editeur.current = createCornerEditor({
        container: hote.current,
        image: cadrage,
        corners: trouve?.success ? (trouve.corners as CornerPoints) : undefined,
        magnifier: { enabled: true, zoom: 2, size: 110 },
        toolbar: { labels: { reset: t("retablir"), cancel: t("annuler"), apply: t("valider") } },
        theme: { accent },
        onCancel: () => {
          editeur.current?.destroy();
          editeur.current = null;
          setCadrage(null);
          setPages((p) => {
            if (p.length === 0) setOuvert(false);
            return p;
          });
        },
        onConfirm: async (coins) => {
          const extrait = await extractDocument(cadrage, coins, { output: "canvas" });
          editeur.current?.destroy();
          editeur.current = null;
          setCadrage(null);
          const redressee = extrait.output as HTMLCanvasElement;
          const filtree = appliquer(redressee, "texte");
          setPages((p) => {
            setChoisie(p.length);
            return [...p, { id: crypto.randomUUID(), redressee, filtre: "texte", apercu: filtree.toDataURL("image/jpeg", 0.5) }];
          });
        },
      });
    })();
    return () => {
      fini = true;
      editeur.current?.destroy();
      editeur.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un éditeur par photo
  }, [cadrage]);

  if (!estTactile) return null;

  const photo = async (fichier: File | undefined) => {
    if (!fichier) return;
    setErreur(false);
    setOuvert(true);
    setCadrage(await chargerLaPhoto(fichier));
  };

  const changerLeFiltre = (filtre: Filtre) =>
    setPages((p) =>
      p.map((page, i) => (i === choisie ? { ...page, filtre, apercu: appliquer(page.redressee, filtre).toDataURL("image/jpeg", 0.5) } : page))
    );

  const deplacer = (sens: -1 | 1) =>
    setPages((p) => {
      const j = choisie + sens;
      if (j < 0 || j >= p.length) return p;
      const copie = [...p];
      [copie[choisie], copie[j]] = [copie[j], copie[choisie]];
      setChoisie(j);
      return copie;
    });

  const retirer = () =>
    setPages((p) => {
      const reste = p.filter((_, i) => i !== choisie);
      setChoisie(Math.max(0, choisie - 1));
      if (reste.length === 0) setOuvert(false);
      return reste;
    });

  const fermer = () => {
    setOuvert(false);
    setPages([]);
    setCadrage(null);
  };

  const terminer = async () => {
    setOccupe(true);
    setErreur(false);
    try {
      const corps = new FormData();
      corps.append("ajuster", ajuster ? "1" : "0");
      for (const [i, page] of pages.entries()) {
        corps.append("pages", await encoder(appliquer(page.redressee, page.filtre), page.filtre), `p${i + 1}`);
      }
      const r = await apiFetch("/api/scan/pdf", { method: "POST", body: corps, headers: getActiveAccountSlotHeaders() });
      if (!r.ok) throw new Error(String(r.status));
      // Le nom choisi, `.pdf` ajouté s'il manque ; vide, celui du serveur.
      const choisi = nom.trim().replace(/[/\\]/g, "-");
      const nomFinal = choisi ? (/\.pdf$/i.test(choisi) ? choisi : `${choisi}.pdf`) : (/filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "scan.pdf");
      onFichier(new File([await r.blob()], nomFinal, { type: "application/pdf" }));
      fermer();
    } catch {
      setErreur(true);
    } finally {
      setOccupe(false);
    }
  };

  const courante = pages[choisie];

  return (
    <>
      <Button type="button" variant="outline" size="sm" className={className} onClick={() => entree.current?.click()}>
        <ScanLine className="mr-1.5 h-4 w-4" />
        {t("scanner")}
      </Button>
      <input
        ref={entree}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void photo(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {ouvert &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex flex-col bg-background">
            <div className="flex items-center gap-2 border-b border-border px-3 py-2">
              <span className="flex-1 text-sm font-medium tabular-nums">{t("pages", { n: pages.length, max: pagesMax })}</span>
              <label className="flex items-center gap-1.5 text-sm" title={t("ajuster_aide")}>
                <input type="checkbox" checked={ajuster} onChange={(e) => changerAjuster(e.target.checked)} className="h-4 w-4 accent-primary" />
                {t("ajuster")}
              </label>
              <button type="button" onClick={fermer} title={t("annuler")} className="rounded p-1.5 hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            {cadrage ? (
              <div ref={hote} className="relative min-h-0 flex-1 bg-black" />
            ) : (
              <>
                <div className="flex min-h-0 flex-1 items-center justify-center bg-muted/40 p-3">
                  {courante && <img src={courante.apercu} alt="" className="max-h-full max-w-full object-contain shadow" />}
                </div>
                {courante && (
                  <div className="flex items-center gap-1 border-t border-border px-3 py-2">
                    {FILTRES.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => changerLeFiltre(f)}
                        className={cn("rounded-md px-2.5 py-1 text-sm", courante.filtre === f ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                      >
                        {t(`filtre_${f}`)}
                      </button>
                    ))}
                    <span className="flex-1" />
                    <button type="button" onClick={() => deplacer(-1)} disabled={choisie === 0} title={t("avant")} className="rounded p-1.5 hover:bg-muted disabled:opacity-30">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => deplacer(1)} disabled={choisie >= pages.length - 1} title={t("apres")} className="rounded p-1.5 hover:bg-muted disabled:opacity-30">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={retirer} title={t("retirer")} className="rounded p-1.5 text-destructive hover:bg-muted">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <div className="flex gap-2 overflow-x-auto border-t border-border px-3 py-2">
                  {pages.map((p, i) => (
                    <button key={p.id} type="button" onClick={() => setChoisie(i)} className={cn("h-16 w-12 flex-none overflow-hidden rounded border-2", i === choisie ? "border-primary" : "border-transparent")}>
                      <img src={p.apercu} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
                {erreur && <p role="alert" className="px-3 text-sm text-destructive">{t("echec")}</p>}
                <label className="flex items-center gap-2 border-t border-border px-3 pt-3 text-sm">
                  <span className="shrink-0 text-muted-foreground">{t("nom")}</span>
                  <input
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    placeholder="scan.pdf"
                    maxLength={120}
                    className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  />
                </label>
                <div className="flex gap-2 px-3 py-3">
                  <Button type="button" variant="outline" className="flex-1" disabled={pages.length >= pagesMax || occupe} onClick={() => entree.current?.click()}>
                    <Plus className="mr-1.5 h-4 w-4" />
                    {t("page_suivante")}
                  </Button>
                  <Button type="button" className="flex-1" disabled={pages.length === 0 || occupe} onClick={() => void terminer()}>
                    {occupe && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    {t("terminer")}
                  </Button>
                </div>
              </>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
