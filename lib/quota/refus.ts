/**
 * **Le refus de quota, lu par les écrans** (chantier 0.10.4, lot 4). Le socle
 * le rend de deux façons : une erreur JMAP au relais (*Files*), une réponse
 * JSON aux routes (LMS, WebDAV). Les deux portent les mêmes données.
 */
export interface RefusDeQuota {
  utilise: number;
  quota: number;
  demande: number;
}

/** Une erreur JMAP qui garde ce que le serveur a répondu, et non sa seule description. */
export class ErreurJmap extends Error {
  constructor(
    message: string,
    readonly detail: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ErreurJmap';
  }
}

/** Le refus de quota que porte une erreur ou un corps de réponse ; rien sinon. Pur. */
export function refusDeQuota(source: unknown): RefusDeQuota | null {
  const d = (source instanceof ErreurJmap ? source.detail : source) as Record<string, unknown> | null;
  if (!d || typeof d !== 'object') return null;
  if (d.error !== 'quota_depasse' && d.description !== 'quota_depasse') return null;
  const [utilise, quota, demande] = [d.utilise, d.quota, d.demande].map(Number);
  return [utilise, quota, demande].every(Number.isFinite) ? { utilise, quota, demande } : null;
}

/** Les trois données d'un refus, mises en forme pour un message. Pur. */
export function donneesDuRefus(q: RefusDeQuota, taille: (octets: number) => string): Record<'utilise' | 'quota' | 'demande', string> {
  return { utilise: taille(q.utilise), quota: taille(q.quota), demande: taille(q.demande) };
}
