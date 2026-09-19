import { adresseProposee } from '@/lib/sis/adresse';
import { normaliserNom, normaliserPrenom } from '@/lib/sis/noms';

/**
 * **L'import de la rentrée — lu, simulé, puis seulement écrit.**
 *
 * Le modèle est celui de cpgesis, qui l'avait éprouvé sur une vraie rentrée :
 * on rend le fichier ligne à ligne avec ce qu'on en a compris et ce qui cloche,
 * **avant** d'écrire quoi que ce soit. Un import qui écrit d'abord et rend
 * compte ensuite laisse quelqu'un devant une base à moitié juste.
 *
 * Rien ne se détruit jamais implicitement : une ligne absente du fichier ne
 * supprime personne.
 */
export interface LigneImport {
  /** Le numéro de ligne dans le fichier, tel que l'utilisateur le voit. */
  rang: number;
  nom: string;
  prenom: string;
  classe: string;
  mailSecondaire: string;
  /** L'adresse du centre, formée `nom.prenom@domaine`. */
  email: string;
  /** `null` quand la ligne est bonne. */
  motif: string | null;
}

/** Les comptes qui ne sont pas des personnes : un fichier ne les inscrit pas. */
export const NON_PERSONNES = new Set([
  'admin',
  'sisadmin',
  'recette',
  'recette-totp',
  'diffuseur',
  'temoin'
]);

/**
 * La classe `MP*` est le groupe `mps` dans l'annuaire : l'étoile se dit « s ».
 * Normaliser en minuscules ne suffit donc pas, et le découvrir à la poussée
 * plutôt qu'ici rattacherait les élèves de MP* à rien du tout.
 */
export function normaliserClasse(nom: string): string {
  return nom.trim().toLowerCase().replace(/\s+/g, '').replace(/\*/g, 's');
}

/**
 * Découpe une ligne CSV en respectant les guillemets. Écrit ici plutôt
 * qu'emprunté : une dépendance de plus pour trois lignes de code, et une
 * surface de plus à suivre à chaque montée de version.
 */
function decouper(ligne: string): string[] {
  const champs: string[] = [];
  let courant = '';
  let entreGuillemets = false;

  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];

    if (c === '"') {
      if (entreGuillemets && ligne[i + 1] === '"') {
        courant += '"';
        i++;
      } else {
        entreGuillemets = !entreGuillemets;
      }
    } else if (c === ',' && !entreGuillemets) {
      champs.push(courant);
      courant = '';
    } else {
      courant += c;
    }
  }

  champs.push(courant);
  return champs.map((c) => c.trim());
}

export interface ContexteImport {
  domaine: string;
  /** Les classes ouvertes, par nom normalisé. */
  classes: Map<string, { id: string; annee: string; anneeDeCycle: number }>;
  /** Les adresses du centre déjà prises. */
  adressesPrises: Set<string>;
}

/**
 * Lit le fichier et rend **toutes** les lignes, bonnes comme mauvaises.
 *
 * On ne s'arrête pas à la première erreur : celui qui corrige un fichier de
 * 194 lignes veut les voir toutes d'un coup, pas les découvrir une par une.
 */
export function lireImport(contenu: string, contexte: ContexteImport): LigneImport[] {
  // Le BOM d'Excel et les lignes vides de tête ne sont pas des données.
  const lignes = contenu.replace(/^\uFEFF/, '').split(/\r?\n/);
  const resultat: LigneImport[] = [];
  const vuesDansLeFichier = new Set<string>();

  let enTeteVu = false;

  for (let i = 0; i < lignes.length; i++) {
    const brute = lignes[i];
    if (!brute.trim()) continue;

    const champs = decouper(brute);

    // L'en-tête se reconnaît à son premier champ, et se saute une seule fois.
    if (!enTeteVu && /^nom$/i.test(champs[0] ?? '')) {
      enTeteVu = true;
      continue;
    }

    const [nomBrut = '', prenomBrut = '', , classe = '', mailSecondaire = ''] = champs;
    // Un fichier vient d'un tableur : sa casse est celle que quelqu'un a
    // tapée. On conforme à la lecture, pour que l'aperçu montre ce qui sera
    // écrit — et non ce qui a été saisi.
    const nom = normaliserNom(nomBrut);
    const prenom = normaliserPrenom(prenomBrut);
    const rang = i + 1;

    const pousser = (motif: string | null) =>
      resultat.push({ rang, nom, prenom, classe, mailSecondaire, email: '', motif });

    if (!nom || !prenom) {
      pousser('nom_ou_prenom_manquant');
      continue;
    }

    const email = adresseProposee(prenom, nom, contexte.domaine);

    if (!email) {
      pousser('adresse_impossible');
      continue;
    }

    const local = email.split('@')[0];
    const ligne: LigneImport = { rang, nom, prenom, classe, mailSecondaire, email, motif: null };

    if (NON_PERSONNES.has(local)) ligne.motif = 'compte_de_service';
    else if (vuesDansLeFichier.has(email)) ligne.motif = 'doublon_dans_le_fichier';
    else if (contexte.adressesPrises.has(email)) ligne.motif = 'adresse_deja_prise';
    else if (classe && !contexte.classes.has(normaliserClasse(classe))) ligne.motif = 'classe_inconnue';

    vuesDansLeFichier.add(email);
    resultat.push(ligne);
  }

  return resultat;
}
