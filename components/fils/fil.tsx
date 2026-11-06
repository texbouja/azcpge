"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CornerUpLeft, EyeOff, Loader2, Pencil, Send, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { extrait } from "@/lib/fils/regles";
import { citationEnCours } from "@/lib/fils/citations";
import { TexteDeMessage } from "./texte";

/**
 * **Un fil** (chantier 0.23, lot 1) — ses messages, et de quoi écrire.
 *
 * Le composant ne sait rien de l'objet : il parle à la route que le module
 * lui donne (`adresse`), qui rend les messages et les droits de qui lit, et
 * reçoit `POST { texte, reponseA? }`, `PATCH { messageId, texte }` et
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
  /** Le message auquel il répond (0.23.1). */
  reponse: { id: string; nom: string; extrait: string; masque: boolean } | null;
}

export interface EtatDuFil {
  messages: MessageDuFil[];
  ecrire: boolean;
  /** Ce que la route dit de plus sur l'objet — l'état d'une réclamation. */
  [cle: string]: unknown;
}

/** `30/09/26 22:14` — l'heure murale telle qu'elle vient, sans fuseau. */
const quand = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}/${mural.slice(2, 4)} ${mural.slice(11, 16)}`;

/** Le rappel d'une réponse : à qui, et le début de ce qu'il disait. Un clic ramène au message. */
function Rappel({ reponse, onAller, onRetirer }: { reponse: NonNullable<MessageDuFil["reponse"]>; onAller?: () => void; onRetirer?: () => void }) {
  const t = useTranslations("fils");
  return (
    <div className="flex items-stretch gap-1 rounded-md border-s-2 border-primary/60 bg-muted/50 text-xs">
      <button type="button" onClick={onAller} disabled={!onAller} title={onAller ? t("aller_au_message") : undefined} className="min-w-0 flex-1 px-2 py-1 text-start enabled:hover:bg-muted">
        <span className="font-medium text-foreground">{reponse.nom}</span>
        <span className="ms-2 text-muted-foreground">{reponse.masque ? <em>{t("masque")}</em> : reponse.extrait}</span>
      </button>
      {onRetirer && (
        <button type="button" onClick={onRetirer} title={t("ne_plus_repondre")} className="px-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

type Citable = { cle: string; nom: string };

/**
 * **L'écriture d'un message** — `@` propose ceux qu'on peut citer (0.23.1),
 * comme une messagerie : la route du fil les filtre à mesure qu'on tape
 * (`?citer=`), et ne rend que ceux qui lisent l'objet.
 */
function Redaction({ adresse, citations, initial, envoyer, annuler, libelle, rappel }: { adresse: string; citations: Readonly<Record<string, string>>; initial: string; envoyer: (texte: string) => Promise<boolean>; annuler?: () => void; libelle: string; rappel?: ReactNode }) {
  const t = useTranslations("fils");
  const [texte, setTexte] = useState(initial);
  const [apercu, setApercu] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const zone = useRef<HTMLTextAreaElement>(null);
  const [enCours, setEnCours] = useState<{ debut: number; frappe: string } | null>(null);
  const [propositions, setPropositions] = useState<Citable[]>([]);
  const [actif, setActif] = useState(0);
  // Les noms de ceux qu'on vient de citer : l'aperçu les montre avant l'envoi.
  const [choisis, setChoisis] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!enCours) return setPropositions([]);
    let vivant = true;
    const minuteur = window.setTimeout(async () => {
      const r = await apiFetch(`${adresse}${adresse.includes("?") ? "&" : "?"}citer=${encodeURIComponent(enCours.frappe)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
      const lus = r?.ok ? (((await r.json()) as { personnes?: Citable[] }).personnes ?? []) : [];
      if (vivant) {
        setPropositions(lus);
        setActif(0);
      }
    }, 150);
    return () => {
      vivant = false;
      window.clearTimeout(minuteur);
    };
  }, [enCours, adresse]);

  const suivre = (valeur: string, curseur: number) => {
    setTexte(valeur);
    setEnCours(citationEnCours(valeur.slice(0, curseur)));
  };

  const citer = (p: Citable) => {
    const curseur = zone.current?.selectionStart ?? texte.length;
    if (!enCours) return;
    const insere = `@${p.cle} `;
    const valeur = texte.slice(0, enCours.debut) + insere + texte.slice(curseur);
    setTexte(valeur);
    setChoisis((c) => ({ ...c, [p.cle]: p.nom }));
    setEnCours(null);
    const position = enCours.debut + insere.length;
    window.setTimeout(() => {
      zone.current?.focus();
      zone.current?.setSelectionRange(position, position);
    }, 0);
  };
  const ouverte = enCours !== null && propositions.length > 0;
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
      {rappel}
      <div className="flex gap-1 text-xs">
        {([false, true] as const).map((a) => (
          <button key={String(a)} type="button" onClick={() => setApercu(a)} className={cn("rounded px-2 py-1", apercu === a ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/60")}>
            {a ? t("apercu") : t("ecrire")}
          </button>
        ))}
      </div>
      {apercu ? (
        <div className="min-h-[5rem] rounded-md border border-border p-2">{texte.trim() ? <TexteDeMessage texte={texte} citations={{ ...citations, ...choisis }} /> : null}</div>
      ) : (
        <div className="relative">
          <textarea
            dir="auto"
            ref={zone}
            value={texte}
            onChange={(e) => suivre(e.target.value, e.target.selectionStart)}
            onClick={(e) => suivre(e.currentTarget.value, e.currentTarget.selectionStart)}
            onBlur={() => setEnCours(null)}
            onKeyDown={(e) => {
              if (ouverte) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setActif((a) => (a + (e.key === "ArrowDown" ? 1 : propositions.length - 1)) % propositions.length);
                  return;
                }
                if (e.key === "Enter" || e.key === "Tab") {
                  e.preventDefault();
                  citer(propositions[actif]);
                  return;
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  setEnCours(null);
                  return;
                }
              }
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void partir();
            }}
            rows={3}
            title={t("syntaxe")}
            role="combobox"
            aria-expanded={ouverte}
            aria-autocomplete="list"
            className="block w-full resize-y rounded-md border border-border bg-background p-2 text-sm"
          />
          {/* Au-dessus, comme une messagerie : sous la zone, le clavier du téléphone et la barre du bas la couvriraient. */}
          {ouverte && (
            <ul role="listbox" className="absolute inset-x-0 bottom-full z-20 mb-1 max-h-64 overflow-y-auto rounded-md border border-border bg-background shadow-lg">
              {propositions.map((p, i) => (
                <li
                  key={p.cle}
                  role="option"
                  aria-selected={i === actif}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => citer(p)}
                  className={cn("flex cursor-pointer items-baseline gap-2 px-3 py-2 text-sm", i === actif ? "bg-muted" : "hover:bg-muted/60")}
                >
                  <span className="min-w-0 flex-1 truncate">{p.nom}</span>
                  <span className="text-xs text-muted-foreground">@{p.cle}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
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
  const [reponseA, setReponseA] = useState<MessageDuFil | null>(null);
  const [eclaire, setEclaire] = useState<string | null>(null);
  const redaction = useRef<HTMLDivElement>(null);

  /** Ramène au message cité, et le signale un instant. */
  const allerA = (id: string) => {
    document.getElementById(`message-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setEclaire(id);
    window.setTimeout(() => setEclaire((e) => (e === id ? null : e)), 1600);
  };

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

  const citations = (etat?.citations ?? {}) as Record<string, string>;

  if (!etat) return <div className="py-4 text-center">{erreur ? <span className="text-sm text-destructive">{erreur}</span> : <Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" />}</div>;

  return (
    <div className="space-y-3">
      {etat.messages.map((m) => (
        <div key={m.id} id={`message-${m.id}`} className={cn("group space-y-1 rounded-md transition-colors", eclaire === m.id && "bg-primary/10")}>
          <div className="flex items-baseline gap-2 text-xs">
            <span className="font-medium text-foreground">{m.nom}</span>
            <span className="tabular-nums text-muted-foreground">{quand(m.ecritLe)}</span>
            {m.corrige && !m.masque && <span className="text-muted-foreground">· {t("modifie")}</span>}
            <span className="ml-auto flex gap-1">
              {etat.ecrire && !m.masque && (
                <button
                  type="button"
                  onClick={() => {
                    setReponseA(m);
                    window.setTimeout(() => redaction.current?.querySelector("textarea")?.focus(), 0);
                  }}
                  title={t("repondre")}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <CornerUpLeft className="h-3.5 w-3.5" />
                </button>
              )}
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
          {m.reponse && !m.masque && <Rappel reponse={m.reponse} onAller={() => allerA(m.reponse!.id)} />}
          {m.masque ? (
            <p className="text-sm italic text-muted-foreground">{t("masque")}</p>
          ) : enCorrection === m.id ? (
            <Redaction
              adresse={adresse}
              citations={citations}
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
            <TexteDeMessage texte={m.texte} citations={citations} />
          )}
        </div>
      ))}
      {erreur && <p className="text-sm text-destructive">{erreur}</p>}
      {etat.ecrire && (
        <div ref={redaction}>
          <Redaction
            adresse={adresse}
            citations={citations}
            initial=""
            libelle={t("envoyer")}
            rappel={reponseA ? <Rappel reponse={{ id: reponseA.id, nom: reponseA.nom, extrait: extrait(reponseA.texte), masque: false }} onAller={() => allerA(reponseA.id)} onRetirer={() => setReponseA(null)} /> : undefined}
            envoyer={async (texte) => {
              const ok = await envoyer("POST", { texte, reponseA: reponseA?.id });
              if (ok) setReponseA(null);
              return ok;
            }}
          />
        </div>
      )}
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
