"use client";

/**
 * **La cloche** (chantier 0.04.7, lot 3) — les dernières notifications du
 * compte, lues ou non. Celles du système disparaissent trop vite (Sadik) :
 * le socle les garde, et la cloche les montre à côté du compte, au bureau
 * dans le rail, au téléphone dans l'en-tête.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { isDocumentRTL } from "@/i18n/direction";
import { cn } from "@/lib/utils";

interface Gardee {
  id: number;
  titre: string;
  texte: string;
  lien: string | null;
  le: string;
  lue: boolean;
}

/** `30/10 08:14` — l'heure murale du centre, telle que le socle la donne. */
const quand = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)} ${mural.slice(11, 16)}`;

const RELEVE_MS = 60_000;

export function Cloche({ variant }: { variant: "rail" | "header" }) {
  const t = useTranslations("cloche");
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [etat, setEtat] = useState<{ notifications: Gardee[]; nonLues: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<CSSProperties>({});
  const boutonRef = useRef<HTMLButtonElement>(null);
  const panneauRef = useRef<HTMLDivElement>(null);

  const relever = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications", { credentials: "include", cache: "no-store" });
      if (r.ok) setEtat(await r.json());
    } catch {
      // Le prochain relevé dira.
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    void relever();
    const minuterie = setInterval(() => document.visibilityState === "visible" && void relever(), RELEVE_MS);
    const surVisible = () => document.visibilityState === "visible" && void relever();
    const surMessage = (e: MessageEvent) => e.data?.kind === "azcpge-notification" && void relever();
    document.addEventListener("visibilitychange", surVisible);
    navigator.serviceWorker?.addEventListener("message", surMessage);
    return () => {
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", surVisible);
      navigator.serviceWorker?.removeEventListener("message", surMessage);
    };
  }, [isAuthenticated, relever]);

  useLayoutEffect(() => {
    if (!open || !boutonRef.current) return;
    const r = boutonRef.current.getBoundingClientRect();
    const rtl = isDocumentRTL();
    if (variant === "header") {
      setStyle({ position: "fixed", top: r.bottom + 4, ...(rtl ? { left: 8 } : { right: 8 }) });
    } else {
      setStyle(
        rtl
          ? { position: "fixed", right: window.innerWidth - r.left + 8, bottom: Math.max(8, window.innerHeight - r.bottom) }
          : { position: "fixed", left: r.right + 8, bottom: Math.max(8, window.innerHeight - r.bottom) }
      );
    }
  }, [open, variant]);

  useEffect(() => {
    if (!open) return;
    const dehors = (e: MouseEvent) => {
      const cible = e.target as Node;
      if (!panneauRef.current?.contains(cible) && !boutonRef.current?.contains(cible)) setOpen(false);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [open]);

  const marquer = async (ids?: number[]) => {
    setEtat((e) =>
      e && {
        notifications: e.notifications.map((n) => (!ids || ids.includes(n.id) ? { ...n, lue: true } : n)),
        nonLues: ids ? Math.max(0, e.nonLues - e.notifications.filter((n) => ids.includes(n.id) && !n.lue).length) : 0
      }
    );
    await fetch("/api/notifications/lues", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(ids ? { ids } : {})
    }).catch(() => undefined);
  };

  const ouvrir = (n: Gardee) => {
    setOpen(false);
    if (!n.lue) void marquer([n.id]);
    if (n.lien) router.push(n.lien);
  };

  if (!isAuthenticated) return null;
  const nonLues = etat?.nonLues ?? 0;

  return (
    <>
      <button
        ref={boutonRef}
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) void relever();
        }}
        title={nonLues ? t("non_lues", { count: nonLues }) : t("titre")}
        aria-label={t("titre")}
        aria-expanded={open}
        className={cn(
          "relative flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          variant === "header" ? "h-11 w-11" : "h-10 w-10"
        )}
      >
        <Bell className={variant === "header" ? "h-5 w-5" : "h-[18px] w-[18px]"} />
        {nonLues > 0 && (
          <span className="absolute end-1.5 top-1.5 min-w-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
            {nonLues > 99 ? "99+" : nonLues}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={panneauRef}
            style={style}
            role="dialog"
            aria-label={t("titre")}
            className="z-50 flex max-h-[70vh] w-80 max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-lg border border-border bg-background text-foreground shadow-lg"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
              <span className="text-sm font-semibold">{t("titre")}</span>
              {nonLues > 0 && (
                <button type="button" onClick={() => void marquer()} className="text-xs text-primary hover:underline">
                  {t("tout_lu")}
                </button>
              )}
            </div>
            <div className="overflow-y-auto">
              {etat && etat.notifications.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t("aucune")}</p>}
              {etat?.notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => ouvrir(n)}
                  className="flex w-full gap-2 border-b border-border/50 px-3 py-2 text-start last:border-b-0 hover:bg-muted"
                >
                  <span className={cn("mt-1.5 h-2 w-2 flex-shrink-0 rounded-full", n.lue ? "bg-transparent" : "bg-primary")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm", !n.lue && "font-semibold")}>{n.titre}</span>
                      <span className="flex-shrink-0 text-[11px] text-muted-foreground">{quand(n.le)}</span>
                    </span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{n.texte}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
