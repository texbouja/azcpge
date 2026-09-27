"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * **Le fond d'une modale du SIS, rendu hors de l'écran qui l'ouvre.**
 *
 * Rendue dans `<main>`, une modale `fixed` restait prise dans le contexte
 * d'empilement de ses parents : sur téléphone, la barre d'onglets du bas,
 * peinte après, couvrait son pied — Annuler et Enregistrer (0.14, 27 sept.).
 * Portée dans `document.body`, elle passe au-dessus de tout.
 */
export function Superposition({ children }: { children: ReactNode }) {
  const [monte, setMonte] = useState(false);
  useEffect(() => setMonte(true), []);
  if (!monte) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">{children}</div>,
    document.body
  );
}
