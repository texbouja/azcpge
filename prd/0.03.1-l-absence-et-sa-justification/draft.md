# 0.03.1 — draft

*Intention de Sadik, 20 sept. 2026, reprise telle quelle.*

> Appel est renommé "Absence" dans la sidebar.
> Le reglement stipule en général qu'une absence se justifie au maximum dans
> les 48 heure qui la suivent, passé ce délai, l'absence est comptabilisée
> comme non justifié et est retiré de l'écran des justifications. La délai se
> décide par configuration. L'occasion d'ajouter une section SIS dans
> Paramètre.
>
> La vue est remaniée :
> Dans les écrans des staff (dont superstaff):
> - la pile des absences selon le délai fixé par les paramètres, rangées par
>   classe, une ligne par ligne avec un champs "justifiée" avec un chekbox (ou
>   un slide), si coché un champs à gauche avec la date de justification et un
>   champs avec la raison de l'absence. Les champs restent grisés sans le
>   check.
> - un récapitulatif de toutes les absences sur une periode selectionaable
>   (mois en cours, trimestre en cours, toute l'année en cours), le
>   récappitulatif est rangé par classe. Un ligne par élève ayant cumulé au
>   moins une absence et les nombres des absences justifiées et des absence non
>   justifiées durant la période indiquées
>
> Dans les écarns d'un prof :
> - Un bouton pour faire l'appel, il lance un modale qui se ferme par le bouton
>   valider ou annuler.
> - l'absence ne se limite pas à l'appel, on y porte
>       - les absences du jour, toute matière confondue
>       - un rappel de toutes les absences dans sa matière, avec selection de
>         la période (comme pour staff). Une ligne par élève portant le nombre
>         d'absences justifiées et celles non justifiée
>
> Dans les écrans d'un élève
> il voit l'historique de toutes ses absences et de leurs status justifié ou
> non justifiée.
>
> Le prof produit l'absence, les staffs sont les seuls qui décident du status
> justifié, l'élève voit toutes ses absences depuis le début de l'année.
