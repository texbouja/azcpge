import { SisApp } from "@/components/sis/sis-app";

// Permaliens SIS, modèle du calendrier :
//   /sis                  le premier écran permis par le RBAC d'écran
//   /sis/inscriptions     la liste des personnes (0.02 : vide)
//   /sis/fiche            sa fiche, à soi
//   /sis/import           l'import de la rentrée (superStaff)
// L'écran demandé doit être permis — sinon le module retombe sur le premier
// qui l'est : hors de portée, introuvable.
export default async function SisRoute({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await params;
  return <SisApp linkSegments={segments ?? []} />;
}
