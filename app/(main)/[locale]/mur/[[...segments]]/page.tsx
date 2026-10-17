import { MurApp } from "@/components/mur/mur-app";

// Permaliens du Mur (chantier 0.60) :
//   /mur                                  les annonces
//   /mur/annonces[/<id>]                  le mur, une annonce
//   /mur/programmes[/<id>]                les programmes officiels
//   /mur/articles[/<id>]                  le blog
//   /mur/temoignages/<matière>[/planches] les témoignages d'une matière
export default async function MurRoute({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await params;
  return <MurApp linkSegments={segments ?? []} />;
}
