import { LmsApp } from "@/components/lms/lms-app";

// Permaliens du LMS, modèle du SIS :
//   /lms                               le premier cours de la barre
//   /lms/cours/<classeId>/<matiereId>  un cours
//   /lms/espace/<groupe>               un espace commun entre professeurs
export default async function LmsRoute({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await params;
  return <LmsApp linkSegments={segments ?? []} />;
}
