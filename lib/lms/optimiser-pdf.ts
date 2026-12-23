/**
 * **Alléger une copie scannée** (chantier 0.99, lot 6 ; Sadik, 23 déc. 2026)
 * — Ghostscript la réécrit, ses images ramenées à 150 ppi, la résolution à
 * laquelle la correction lit les pages : une application de scan les rend à
 * 300, et la copie pèse trois fois plus que ce qu'on en lit.
 *
 * Un PDF que Ghostscript ne lit pas entier — tronqué, par exemple — est
 * refusé : il le dit par `**** Error`, et rend pourtant 0. Un PDF que la
 * réécriture n'allège pas se garde tel quel.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export class PdfRefuse extends Error {
  constructor(readonly code: 'pdf_illisible' | 'pdf_invalide' | 'optimisation_indisponible') {
    super(code);
  }
}

const RESOLUTION = 150;
const DELAI_MS = 180_000;

export const OPTIONS_GHOSTSCRIPT = [
  '-q',
  '-dSAFER',
  '-dBATCH',
  '-dNOPAUSE',
  '-sDEVICE=pdfwrite',
  '-dCompatibilityLevel=1.6',
  '-dDetectDuplicateImages=true',
  '-dDownsampleColorImages=true',
  '-dDownsampleGrayImages=true',
  `-dColorImageResolution=${RESOLUTION}`,
  `-dGrayImageResolution=${RESOLUTION}`,
  '-dColorImageDownsampleThreshold=1.2',
  '-dGrayImageDownsampleThreshold=1.2',
  '-dAutoFilterColorImages=false',
  '-dAutoFilterGrayImages=false',
  '-dColorImageFilter=/DCTEncode',
  '-dGrayImageFilter=/DCTEncode',
  '-dJPEGQ=75'
];

/** Le PDF allégé, ou l'original s'il est déjà plus léger. */
export async function optimiserLePdf(octets: Uint8Array): Promise<Uint8Array> {
  if (Buffer.from(octets.subarray(0, 5)).toString('latin1') !== '%PDF-') throw new PdfRefuse('pdf_invalide');
  const dossier = await mkdtemp(join(tmpdir(), 'azcpge-copie-'));
  try {
    const entree = join(dossier, 'scan.pdf');
    const sortie = join(dossier, 'allege.pdf');
    await writeFile(entree, octets);
    const { code, sortieTexte } = await new Promise<{ code: number | null; sortieTexte: string }>((resolve, reject) => {
      const gs = spawn('gs', [...OPTIONS_GHOSTSCRIPT, `-sOutputFile=${sortie}`, entree], { stdio: ['ignore', 'pipe', 'pipe'] });
      let texte = '';
      gs.stdout.on('data', (d) => (texte += d));
      gs.stderr.on('data', (d) => (texte += d));
      const minuteur = setTimeout(() => gs.kill('SIGKILL'), DELAI_MS);
      gs.on('error', (e) => (clearTimeout(minuteur), reject(e)));
      gs.on('close', (c) => (clearTimeout(minuteur), resolve({ code: c, sortieTexte: texte })));
    }).catch(() => {
      throw new PdfRefuse('optimisation_indisponible');
    });
    if (code !== 0 || sortieTexte.includes('**** Error')) throw new PdfRefuse('pdf_illisible');
    const allege = new Uint8Array(await readFile(sortie));
    return allege.length > 0 && allege.length < octets.length ? allege : octets;
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
}
