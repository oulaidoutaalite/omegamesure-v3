// Resume d'un tableau de specifications pour la liste d'une categorie.
//
// Sur le modele de scitekglobal.com : sous le nom du produit, une ligne
// « Modele : A ; B ; C » puis quelques lignes « Libelle : valeurs », pour qu'on
// puisse comparer les produits SANS ouvrir chaque fiche.
//
// ⚠️ Rien n'est invente ni reformule : on ne fait que RELIRE le tableau deja
// publie sur la fiche (memes cellules, memes glossaires d'affichage). Quand le
// tableau ne donne rien d'exploitable, la liste retombe sur la description
// courte du produit.
//
// Les tableaux en base ont deux orientations :
//   · « une ligne par caracteristique » : 1re colonne « Caracteristique », les
//     autres colonnes sont soit des MODELES (« BR-4V560 », « BR-4V670 »…), soit
//     des en-tetes generiques (« Valeur », « Valeur 2 », « Col. 3 ») ;
//   · « une ligne par modele » : les en-tetes sont les caracteristiques, et la
//     1re colonne porte souvent la reference (« Modele », « N° de catalogue »).
import { translateSpecLabel, translateSpecValue } from '@/lib/spec-labels'

export type LigneSpec = { label: string; valeur: string }
export type ResumeSpecs = { modeles: string[]; lignes: LigneSpec[] }

type Tableau = { columns: string[]; rows: string[][] }

const COLONNE_LIBELLES = /^(caract[ée]ristiques?|characteristics?|param[èe]tres?|parameters?|sp[ée]cifications?|specifications?|item|désignation|designation)$/i
const EN_TETE_GENERIQUE = /^(valeurs?|values?|col\.)(\s*\d+)?$/i
const COLONNE_REFERENCE = /mod[èe]le|model|r[ée]f[ée]rence|^r[ée]f\b|catalog|code|article|part\s*n|cat\.?\s*n/i
const VIDE = /^[\s—–\-/]*$/

/** Valeurs distinctes, dans l'ordre, au plus `max` (le reste devient « … »). */
function distinctes(valeurs: string[], max: number): string {
  const vues: string[] = []
  for (const v of valeurs) {
    const t = String(v ?? '').trim()
    if (!t || VIDE.test(t) || vues.includes(t)) continue
    vues.push(t)
  }
  return vues.length > max ? `${vues.slice(0, max).join(' ; ')} ; …` : vues.join(' ; ')
}

export function resumeSpecs(specs: unknown, locale: string, max = 5): ResumeSpecs {
  const s = specs as Tableau | null
  if (!s || !Array.isArray(s.columns) || !Array.isArray(s.rows) || !s.rows.length) {
    return { modeles: [], lignes: [] }
  }
  const cols = s.columns.map((c) => String(c ?? '').trim())
  const lignes: LigneSpec[] = []
  let modeles: string[] = []

  // ⚠️ Seules les lignes CHIFFREES sont retenues (« Capacite : 150 ; 500 »).
  // C'est ce qui ecarte les titres de section que certains catalogues glissent
  // dans le tableau (« Generalites | General »), et les mentions purement
  // verbales qui n'aident pas a comparer deux produits.
  const ajouter = (label: string, valeurs: string[]) => {
    if (lignes.length >= max) return
    const valeur = distinctes(valeurs.map((v) => translateSpecValue(v, locale)), 6)
    if (!label || !valeur || !/\d/.test(valeur)) return
    lignes.push({ label: translateSpecLabel(label, locale), valeur })
  }

  // Tableau « libelle | Valeur » : la colonne des libelles est celle qui precede
  // le premier en-tete generique. Elle n'est pas toujours la premiere (Testo
  // ecrit « Groupe | Caracteristique | Valeur »), et son en-tete est souvent un
  // titre de section (« Temperature - CTN », « Donnees techniques generales »).
  const generique = cols.findIndex((c, j) => j > 0 && (!c || EN_TETE_GENERIQUE.test(c)))
  if (generique > 0) {
    for (const r of s.rows) ajouter(String(r[generique - 1] ?? '').trim(), r.slice(generique))
  } else if (COLONNE_LIBELLES.test(cols[0])) {
    // Les autres en-tetes sont alors des references de modele (« BR-4V560 »…).
    if (cols.length > 2) modeles = cols.slice(1)
    for (const r of s.rows) ajouter(String(r[0] ?? '').trim(), r.slice(1))
  } else {
    const debut = COLONNE_REFERENCE.test(cols[0]) ? 1 : 0
    if (debut === 1) modeles = s.rows.map((r) => String(r[0] ?? '').trim()).filter((m) => m && !VIDE.test(m))
    for (let j = debut; j < cols.length; j++) ajouter(cols[j], s.rows.map((r) => r[j]))
  }

  return { modeles: [...new Set(modeles)], lignes }
}
