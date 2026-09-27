import { describe, expect, it } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { groupeDeLInscription } from '@/lib/sis/groupes-de-serie';

// Une requête qui ne lit que `inscriptions` écrit ses colonnes nues : la
// sous-requête corrélée doit les qualifier elle-même, sans quoi
// `personne_id` désigne la colonne de la vue et tout élève reçoit le premier
// groupe venu (27 sept.).
describe('le groupe d’une inscription', () => {
  it('se corrèle à l’inscription par des colonnes qualifiées', () => {
    const { sql: texte } = new PgDialect().sqlToQuery(groupeDeLInscription('tp'));
    expect(texte).toContain('g.personne_id = "inscriptions"."personne_id"');
    expect(texte).toContain('g.classe_id = "inscriptions"."classe_id"');
    expect(texte).toContain('g.annee = "inscriptions"."annee"');
  });
});
