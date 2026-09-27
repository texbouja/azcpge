/* eslint-disable no-undef -- node script run outside the app's browser globals */
/**
 * **Reprendre les groupes en cohortes** (chantier 0.14 : lot 2, la colle ;
 * lot 4, le TP).
 *
 * Pour chaque classe d'une année dont des élèves portent un groupe
 * (`inscriptions.groupe_colle`, `groupe_tp`) et qui n'a pas encore de série
 * de cette nature : une série « Colles — <classe> » ou « TP — <classe> », une
 * cohorte par groupe porté, ses membres ; puis la cohorte sur ce qui la
 * nommait — pour la colle, la série du colloscope, la rotation, les séances
 * de colle, les rattrapages ; pour le TP, les règles et leurs séances.
 *
 * **Rejouable** : une classe qui a sa série est passée ; une désignation déjà
 * posée ne se réécrit pas. **Sans `--appliquer`, rien ne s'écrit** : le script
 * dit ce qu'il ferait. Avec, il sauvegarde d'abord les lignes qu'il touche
 * (JSON), écrit en une transaction sous verrou d'avis, et trace.
 *
 *   node scripts/reprendre-les-cohortes.mjs colle|tp           ce qu'il ferait
 *   node scripts/reprendre-les-cohortes.mjs colle --essai       la reprise, annulée
 *   node scripts/reprendre-les-cohortes.mjs colle --appliquer   la reprise
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const RACINE = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const { default: postgres } = await import(createRequire(join(RACINE, 'package.json')).resolve('postgres'));
const SAUVEGARDES = process.env.SIS_SAUVEGARDES ?? join(RACINE, '.build', 'sauvegardes-sis');
const VERROU = 70_014;

const [nature, ...options] = process.argv.slice(2);
const essai = options.includes('--essai');
const appliquer = options.includes('--appliquer') || essai;
if (nature !== 'colle' && nature !== 'tp') {
  console.error('Usage : node scripts/reprendre-les-cohortes.mjs colle|tp [--essai|--appliquer]');
  process.exit(2);
}
const COLONNE = nature === 'colle' ? 'groupe_colle' : 'groupe_tp';
const LIBELLE = nature === 'colle' ? 'Colles' : 'TP';

const url = process.env.SIS_DATABASE_URL?.trim();
if (!url) {
  console.error('SIS_DATABASE_URL manque.');
  process.exit(2);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  // Les classes à reprendre : un groupe porté, pas encore de série Colle.
  const aReprendre = await sql`
    select i.annee, i.classe_id, c.nom as classe, ${sql(COLONNE)} as groupe, count(*)::int as eleves
    from inscriptions i join classes c on c.id = i.classe_id
    where ${sql(COLONNE)} is not null
      and not exists (
        select 1 from cohortes k join cohortes_series s on s.id = k.serie_id and s.nature = ${nature}
        join cohortes_classes kc on kc.cohorte_id = k.id
        where k.annee = i.annee and kc.classe_id = i.classe_id)
    group by i.annee, i.classe_id, c.nom, ${sql(COLONNE)}
    order by c.nom, ${sql(COLONNE)}`;

  const classes = [...new Map(aReprendre.map((r) => [`${r.annee}|${r.classe_id}`, r])).values()];
  console.log(`${classes.length} classe(s) à reprendre, ${aReprendre.length} groupe(s), ${aReprendre.reduce((n, r) => n + r.eleves, 0)} élève(s).`);
  for (const c of classes) {
    const groupes = aReprendre.filter((r) => r.classe_id === c.classe_id && r.annee === c.annee);
    console.log(`  ${c.annee} ${c.classe} : ${groupes.map((g) => `${g.groupe} (${g.eleves})`).join(', ')}`);
  }

  if (!appliquer) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
  } else {
    // Sauvegarde d'abord : ce que la reprise lit et ce qu'elle touche.
    if (!essai) mkdirSync(SAUVEGARDES, { recursive: true });
    const chemin = join(SAUVEGARDES, `avant-reprise-${nature}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    if (!essai) writeFileSync(
      chemin,
      JSON.stringify({
        inscriptions: await sql`select id, personne_id, classe_id, annee, groupe_colle, groupe_tp from inscriptions`,
        colloscopes: await sql`select id, classe_id, annee, serie_id from colloscopes`,
        rotation: await sql`select ligne_id, colonne, groupe, cohorte_id from colles_rotation`,
        regles: await sql`select id, classe_id, annee, groupe_id, cohorte_id from regles_seance`,
        seances: await sql`select id, type, classe_id, annee, groupe_colle, groupe_id, cohorte_id from seances where cohorte_id is not null or groupe_id is not null or type = 'colle'`,
        rattrapages: await sql`select * from periodes_groupes_colle`
      })
    );
    if (!essai) console.log(`\nSauvegarde : ${chemin}`);

    const compte = { series: 0, cohortes: 0, membres: 0, colloscopes: 0, rotation: 0, regles: 0, seances: 0, rattrapages: 0 };
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(${VERROU})`;
      const [nat] = await tx`select droit_membres, droit_animateurs from cohortes_natures where id = ${nature}`;

      for (const c of classes) {
        const serieId = randomUUID();
        await tx`insert into cohortes_series (id, annee, nature, libelle, cree_par) values (${serieId}, ${c.annee}, ${nature}, ${`${LIBELLE} — ${c.classe}`}, 'exploitation')`;
        compte.series++;
        const [a, b] = c.annee.split('-');
        for (const g of aReprendre.filter((r) => r.classe_id === c.classe_id && r.annee === c.annee)) {
          const id = randomUUID();
          await tx`insert into cohortes (id, annee, serie_id, nom, debut_le, fin_le, origine, membres_par, droit_membres, droit_animateurs, cree_par)
                   values (${id}, ${c.annee}, ${serieId}, ${g.groupe}, ${`${a}-09-01`}, ${`${b}-08-31`}, 'officielle', 'liste', ${nat.droit_membres}, ${nat.droit_animateurs}, 'exploitation')`;
          await tx`insert into cohortes_classes (cohorte_id, classe_id) values (${id}, ${c.classe_id})`;
          const m = await tx`insert into cohortes_membres (cohorte_id, serie_id, personne_id)
                             select ${id}, ${serieId}, personne_id from inscriptions
                             where classe_id = ${c.classe_id} and annee = ${c.annee} and ${tx(COLONNE)} = ${g.groupe}`;
          compte.cohortes++;
          compte.membres += m.count;
        }
        if (nature === 'colle') {
          compte.colloscopes += (await tx`update colloscopes set serie_id = ${serieId} where classe_id = ${c.classe_id} and annee = ${c.annee} and serie_id is null`).count;
        }
      }

      if (nature === 'tp') {
        // Les règles et leurs séances désignent la cohorte de leur groupe.
        const tp = tx`(select distinct classe_id, annee, groupe, cohorte_id from groupes_de_serie where nature = 'tp' and cohorte_id is not null)`;
        compte.regles = (
          await tx`update regles_seance r set cohorte_id = x.cohorte_id from ${tp} x
                   where r.cohorte_id is null and r.groupe_id = x.groupe and r.classe_id = x.classe_id and r.annee = x.annee`
        ).count;
        compte.seances = (
          await tx`update seances s set cohorte_id = x.cohorte_id from ${tp} x
                   where s.type <> 'colle' and s.cohorte_id is null and s.groupe_id = x.groupe and s.classe_id = x.classe_id and s.annee = x.annee`
        ).count;
      } else {
        // Les désignations : par le nom, dans la série de la classe.
        compte.rotation = (
          await tx`update colles_rotation r set cohorte_id = g.cohorte_id
                   from colles_lignes l, colloscopes k, groupes_de_colle g
                   where l.id = r.ligne_id and k.id = l.colloscope_id and r.cohorte_id is null
                     and g.classe_id = k.classe_id and g.annee = k.annee and g.groupe = r.groupe and g.cohorte_id is not null`
        ).count;
        compte.seances = (
          await tx`update seances s set cohorte_id = x.cohorte_id
                   from (select distinct classe_id, annee, groupe, cohorte_id from groupes_de_colle where cohorte_id is not null) x
                   where s.type = 'colle' and s.cohorte_id is null and s.groupe_colle = x.groupe and s.classe_id = x.classe_id and s.annee = x.annee`
        ).count;
        compte.rattrapages = (
          await tx`insert into periodes_cohortes (periode_id, cohorte_id)
                   select distinct pg.periode_id, x.cohorte_id
                   from periodes_groupes_colle pg
                   join periodes p on p.id = pg.periode_id
                   join periodes_classes pc on pc.periode_id = pg.periode_id
                   join (select distinct classe_id, annee, groupe, cohorte_id from groupes_de_colle where cohorte_id is not null) x
                     on x.classe_id = pc.classe_id and x.annee = p.annee and x.groupe = pg.groupe
                   on conflict do nothing`
        ).count;
      }

      await tx`insert into traces (id, sujet_id, role, genre, objet, detail)
               values (${randomUUID()}, 'exploitation', 'exploitation', 'ecriture', 'cohorte',
                       ${`reprise ${nature} : ${JSON.stringify(compte)}`})`;
      if (essai) {
        const [t] = await tx`select count(*)::int as vus, count(cohorte_id)::int as en_cohorte from groupes_de_serie where nature = ${nature}`;
        console.log('Essai :', compte, '· vue :', t);
        throw new Error('ESSAI_ANNULE');
      }
    }).catch((e) => {
      if (e.message !== 'ESSAI_ANNULE') throw e;
      console.log('Essai annulé : rien n’est resté en base.');
    });
    if (!essai) console.log('Reprise faite :', compte);
  }

  // Le témoin : la vue ne perd personne.
  const [t] = await sql`select
      (select count(*)::int from inscriptions where ${sql(COLONNE)} is not null) as inscrits,
      (select count(*)::int from groupes_de_serie where nature = ${nature}) as vus,
      (select count(cohorte_id)::int from groupes_de_serie where nature = ${nature}) as en_cohorte`;
  console.log(`Témoin : ${t.inscrits} élève(s) avec un groupe à l’inscription, ${t.vus} vu(s) par la vue, dont ${t.en_cohorte} en cohorte.`);
} finally {
  await sql.end();
}
