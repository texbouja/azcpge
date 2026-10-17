import { LmsApp } from "@/components/lms/lms-app";
import { redirect } from "@/i18n/navigation";
import { adresseDuMur } from "@/lib/mur/adresses";

// Permaliens du LMS, modèle du SIS :
//   /lms                               le premier cours de la barre
//   /lms/cours/<classeId>/<matiereId>  un cours
//   /lms/espace/<groupe>               un espace commun entre professeurs
// Les annonces, les programmes, le blog et les témoignages sont au Mur
// (0.60) : leurs anciennes adresses y mènent, pour toujours — les courriers
// en portent.
export default async function LmsRoute({
  params,
}: {
  params: Promise<{ locale: string; segments?: string[] }>;
}) {
  const { locale, segments } = await params;
  const auMur = adresseDuMur(`/lms/${(segments ?? []).join("/")}`);
  if (auMur) redirect({ href: auMur, locale });
  return <LmsApp linkSegments={segments ?? []} />;
}
