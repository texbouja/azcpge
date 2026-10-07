/**
 * **Ce qu'une tâche du socle reçoit** (chantier 0.15, lot 7) : la base, les
 * droits du compte du centre au nom duquel elle agit, et son journal.
 */
import type { Sql } from 'postgres';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

export interface ContexteDeTache {
  sql: Sql;
  creds: StalwartCredentials;
  /** Sans lui, la tâche dit ce qu'elle ferait et n'envoie rien. */
  pourDeVrai: boolean;
  journal: (ligne: string) => void;
}
