"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

export interface Droit {
  adresse: string;
  acces: "lecture" | "ecriture";
}

interface Personne {
  email: string;
  nom: string;
}

const annuaire = (requete: string) =>
  apiFetch(`/api/lms/annuaire?${requete}`, { headers: getActiveAccountSlotHeaders() })
    .then((r) => (r.ok ? r.json() : { personnes: [] }))
    .then((c: { personnes?: Personne[] }) => c.personnes ?? [])
    .catch(() => [] as Personne[]);

/**
 * **Les droits d'une publication, nommés comme un filtre** (0.20.4) : une
 * étiquette par personne, son accès à côté. La personne retenue, la saisie
 * se vide et la complétion continue pour la suivante.
 */
export function ChampDesDroits({ droits, onChange, fautif }: { droits: Droit[]; onChange: (droits: Droit[]) => void; fautif?: boolean }) {
  const t = useTranslations("lms");
  const liste = useId();
  const entree = useRef<HTMLInputElement>(null);
  const [saisie, setSaisie] = useState("");
  const [proposees, setProposees] = useState<Personne[]>([]);
  const [active, setActive] = useState(0);
  const [ouverte, setOuverte] = useState(false);
  const [noms, setNoms] = useState<Map<string, string | null>>(new Map());

  // Les noms des personnes déjà retenues — en correction, la publication n'a que leurs adresses.
  const inconnusDuChamp = droits.map((d) => d.adresse).filter((a) => !noms.has(a));
  const cleInconnus = inconnusDuChamp.join(",");
  useEffect(() => {
    if (!cleInconnus) return;
    void annuaire(`adresses=${encodeURIComponent(cleInconnus)}`).then((trouvees) =>
      setNoms((avant) => {
        const apres = new Map(avant);
        for (const a of cleInconnus.split(",")) apres.set(a, trouvees.find((p) => p.email === a)?.nom ?? null);
        return apres;
      })
    );
  }, [cleInconnus]);

  // Les propositions, une fois la frappe retombée ; sans celles déjà retenues.
  useEffect(() => {
    const q = saisie.trim();
    if (q.length < 2) return setProposees([]);
    const minuteur = setTimeout(() => {
      void annuaire(`q=${encodeURIComponent(q)}`).then((p) => {
        setProposees(p.filter((x) => !droits.some((d) => d.adresse === x.email)));
        setActive(0);
      });
    }, 250);
    return () => clearTimeout(minuteur);
  }, [saisie, droits]);

  const retenir = (p: Personne | string) => {
    const adresse = (typeof p === "string" ? p : p.email).trim().toLowerCase();
    if (!adresse || droits.some((d) => d.adresse === adresse)) return;
    if (typeof p !== "string") setNoms((avant) => new Map(avant).set(adresse, p.nom));
    onChange([...droits, { adresse, acces: "lecture" }]);
    setSaisie("");
    setProposees([]);
    entree.current?.focus();
  };

  const clavier = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && proposees.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % proposees.length);
    } else if (e.key === "ArrowUp" && proposees.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + proposees.length) % proposees.length);
    } else if (e.key === "Enter") {
      // Entrée retient la proposition, ou l'adresse tapée en entier ; elle ne publie pas.
      if (proposees.length || saisie.includes("@")) e.preventDefault();
      if (proposees.length) retenir(proposees[active]);
      else if (saisie.includes("@")) retenir(saisie);
    } else if (e.key === "Escape") {
      setProposees([]);
    } else if (e.key === "Backspace" && !saisie && droits.length) {
      onChange(droits.slice(0, -1));
    }
  };

  const montrees = ouverte && proposees.length > 0;

  return (
    <div className="relative">
      <div
        onClick={() => entree.current?.focus()}
        className={cn("flex flex-wrap items-center gap-1.5 rounded-md border bg-background px-2 py-1.5", fautif ? "border-red-500" : "border-border")}
      >
        {droits.map((d, i) => {
          const nom = noms.get(d.adresse);
          return (
            <span
              key={d.adresse}
              title={nom === null ? t("personne_inconnue") : d.adresse}
              className={cn("inline-flex max-w-full items-center gap-1 rounded-full border py-0.5 ps-2 pe-1 text-sm", nom === null ? "border-red-500 text-red-500" : "border-border bg-muted")}
            >
              <span className="truncate">{nom ?? d.adresse}</span>
              <select
                value={d.acces}
                onChange={(e) => onChange(droits.map((x, j) => (j === i ? { ...x, acces: e.target.value as Droit["acces"] } : x)))}
                onClick={(e) => e.stopPropagation()}
                aria-label={t("champ_droits")}
                className="rounded bg-transparent text-xs text-muted-foreground"
              >
                <option value="lecture">{t("acces_lecture")}</option>
                <option value="ecriture">{t("acces_ecriture")}</option>
              </select>
              <button type="button" onClick={() => onChange(droits.filter((_, j) => j !== i))} aria-label={t("retirer")} className="rounded-full p-0.5 hover:bg-background">
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          );
        })}
        <input
          ref={entree}
          type="text"
          autoComplete="off"
          role="combobox"
          aria-label={t("chercher_personne")}
          aria-expanded={montrees}
          aria-controls={liste}
          aria-activedescendant={montrees ? `${liste}-${active}` : undefined}
          value={saisie}
          placeholder={droits.length ? "" : t("chercher_personne")}
          onChange={(e) => {
            setSaisie(e.target.value);
            setOuverte(true);
          }}
          onFocus={() => setOuverte(true)}
          onBlur={() => setOuverte(false)}
          onKeyDown={clavier}
          className="min-w-[10ch] flex-1 bg-transparent py-0.5 text-sm outline-none"
        />
      </div>
      {montrees && (
        <ul id={liste} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg">
          {proposees.map((p, i) => (
            <li
              key={p.email}
              id={`${liste}-${i}`}
              role="option"
              aria-selected={i === active}
              // Avant la perte du focus : sans cela, le clic arriverait sur une liste déjà fermée.
              onMouseDown={(e) => {
                e.preventDefault();
                retenir(p);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("cursor-pointer px-3 py-1.5 text-sm", i === active && "bg-muted")}
            >
              <span>{p.nom}</span>
              <span className="ms-2 text-xs text-muted-foreground">{p.email}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
