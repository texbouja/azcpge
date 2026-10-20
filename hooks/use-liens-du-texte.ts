"use client";

import { useEffect, type RefObject } from "react";
import { useRouter } from "@/i18n/navigation";
import { cheminInterne } from "@/lib/lms/liens-internes";

/**
 * **Les liens internes d'un texte rendu** (annonce, article, sujet) suivis
 * par le routeur : la langue de la session est gardée, l'application ne se
 * recharge pas. Un clic avec modificateur, un `target`, un `download` ou un
 * lien externe gardent le comportement du navigateur.
 */
export function useLiensDuTexte(ref: RefObject<HTMLElement | null>) {
  const router = useRouter();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const suivre = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!a || !el.contains(a) || a.hasAttribute("target") || a.hasAttribute("download")) return;
      const chemin = cheminInterne(a.getAttribute("href") ?? "", window.location.origin);
      if (!chemin) return;
      e.preventDefault();
      router.push(chemin as never);
    };
    el.addEventListener("click", suivre);
    return () => el.removeEventListener("click", suivre);
  }, [ref, router]);
}
