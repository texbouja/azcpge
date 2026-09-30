"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { EyeOff, Loader2, Pencil, Send } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { TexteDeMessage } from "./texte";

/**
 * **Un fil** (chantier 0.23, lot 1) — ses messages, et de quoi écrire.
 *
 * Le composant ne sait rien de l'objet : il parle à la route que le module
 * lui donne (`adresse`), qui rend les messages et les droits de qui lit, et
 * reçoit `POST { texte }`, `PATCH { messageId, texte }` et
 * `PATCH { messageId, masquer: true }`. Écrire est un **acte** — le message
 * part vers d'autres : pas de brouillon enregistré, un *Envoyer*.
 */
export interface MessageDuFil {
  id: string;
  auteur: string;
  nom: string;
  texte: string;
  /** Heure murale du centre, `AAAA-MM-JJTHH:MM`. */
  ecritLe: string;
  corrige: boolean;
  masque: boolean;
  corriger: boolean;
  masquer: boolean;
}

export interface EtatDuFil {
  messages: MessageDuFil[];
  ecrire: boolean;
  /** Ce que la route dit de plus sur l'objet — l'état d'une réclamation. */
  [cle: string]: unknown;
}

/** `30/09/26 22:14` — l'heure murale telle qu'elle vient, sans fuseau. */
const quand = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}/${mural.slice(2, 4)} ${mural.slice(11, 16)}`;

function Redaction({ initial, envoyer, annuler, libelle }: { initial: string; envoyer: (texte: string) => Promise<boolean>; annuler?: () => void; libelle: string }) {
  const t = useTranslations("fils");
  const [texte, setTexte] = useState(initial);
  const [apercu, setApercu] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const partir = async () => {
    if (!texte.trim() || envoi) return;
    setEnvoi(true);
    const ok = await envoyer(texte);
    setEnvoi(false);
    if (ok) {
      setTexte("");
      setApercu(false);
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex gap-1 text-xs">
        {([false, true] as const).map((a) => (
          <button key={String(a)} type="button" onClick={() => setApercu(a)} className={cn("rounded px-2 py-1", apercu === a ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/60")}>
            {a ? t("apercu") : t("ecrire")}
          </button>
        ))}
      </div>
      {apercu ? (
        <div className="min-h-[5rem] rounded-md border border-border p-2">{texte.trim() ? <TexteDeMessage texte={texte} /> : null}</div>
      ) : (
        <textarea
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void partir();
          }}
          rows={3}
          title={t("syntaxe")}
          className="block w-full resize-y rounded-md border border-border bg-background p-2 text-sm"
        />
      )}
      <div className="flex justify-end gap-2">
        {annuler && (
          <button type="button" onClick={annuler} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted">
            {t("annuler")}
          </button>
        )}
        <button type="button" onClick={() => void partir()} disabled={!texte.trim() || envoi} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
          {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {libelle}
        </button>
      </div>
    </div>
  );
}

export function Fil({ adresse, onChange }: { adresse: string; onChange?: (etat: EtatDuFil) => void }) {
  const t = useTranslations("fils");
  const [etat, setEtat] = useState<EtatDuFil | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCorrection, setEnCorrection] = useState<string | null>(null);
  const [aMasquer, setAMasquer] = useState<MessageDuFil | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch(adresse, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(t("erreur"));
    const e = (await r.json()) as EtatDuFil;
    setEtat(e);
    setErreur(null);
    onChange?.(e);
  }, [adresse, onChange, t]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const envoyer = async (methode: "POST" | "PATCH", corps: Record<string, unknown>): Promise<boolean> => {
    const r = await apiFetch(adresse, {
      method: methode,
      headers: { ...getActiveAccountSlotHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify(corps)
    }).catch(() => null);
    if (!r?.ok) {
      const raison = r ? ((await r.json().catch(() => ({}))) as { error?: string }).error : undefined;
      setErreur(raison === "texte_trop_long" ? t("texte_trop_long") : t("erreur"));
      return false;
    }
    await charger();
    return true;
  };

  if (!etat) return <div className="py-4 text-center">{erreur ? <span className="text-sm text-destructive">{erreur}</span> : <Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" />}</div>;

  return (
    <div className="space-y-3">
      {etat.messages.map((m) => (
        <div key={m.id} className="group space-y-1">
          <div className="flex items-baseline gap-2 text-xs">
            <span className="font-medium text-foreground">{m.nom}</span>
            <span className="tabular-nums text-muted-foreground">{quand(m.ecritLe)}</span>
            {m.corrige && !m.masque && <span className="text-muted-foreground">· {t("modifie")}</span>}
            <span className="ml-auto flex gap-1">
              {m.corriger && enCorrection !== m.id && (
                <button type="button" onClick={() => setEnCorrection(m.id)} title={t("corriger")} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              {m.masquer && (
                <button type="button" onClick={() => setAMasquer(m)} title={t("masquer")} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                  <EyeOff className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          </div>
          {m.masque ? (
            <p className="text-sm italic text-muted-foreground">{t("masque")}</p>
          ) : enCorrection === m.id ? (
            <Redaction
              initial={m.texte}
              libelle={t("enregistrer")}
              annuler={() => setEnCorrection(null)}
              envoyer={async (texte) => {
                const ok = await envoyer("PATCH", { messageId: m.id, texte });
                if (ok) setEnCorrection(null);
                return ok;
              }}
            />
          ) : (
            <TexteDeMessage texte={m.texte} />
          )}
        </div>
      ))}
      {erreur && <p className="text-sm text-destructive">{erreur}</p>}
      {etat.ecrire && <Redaction initial="" libelle={t("envoyer")} envoyer={(texte) => envoyer("POST", { texte })} />}
      <ConfirmDialog
        isOpen={!!aMasquer}
        onClose={() => setAMasquer(null)}
        onConfirm={async () => {
          const m = aMasquer;
          setAMasquer(null);
          if (m) await envoyer("PATCH", { messageId: m.id, masquer: true });
        }}
        title={t("masquer")}
        message={aMasquer ? `${aMasquer.nom} · ${quand(aMasquer.ecritLe)}` : ""}
        confirmText={t("masquer")}
        variant="destructive"
      />
    </div>
  );
}
