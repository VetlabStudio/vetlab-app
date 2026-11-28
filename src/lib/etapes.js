/* Étapes d'un protocole du Labo : minuteur et encadré « attention ».
   Chaque étape peut avoir un minuteur (minutes ; 0 = aucun) et un
   encadré attention, réglés dans la personnalisation, à la création
   d'un protocole ou dans l'admin. */

/* Sans réglage (étape plus ancienne que ces champs), la durée écrite
   dans l'étape sert de minuteur : « laisser reposer 15-20 minutes »
   donne 15 min. */
const DUREE = /(\d+)\s*(?:(?:-|–|à|to)\s*\d+\s*)?(?:min\b|minutes?\b)/i
export function dureeEtape(etape) {
  const m = `${etape.description || ''} ${etape.titre || ''}`.match(DUREE)
  const n = m ? Number(m[1]) : 0
  return n > 0 && n <= 180 ? n : null
}

export function minuteurEtape(etape) {
  if (etape.minuteur != null) return etape.minuteur > 0 ? etape.minuteur : null
  return dureeEtape(etape)
}

// Valeur de départ du champ minuteur : le réglage, sinon la durée lue dans l'étape.
export function minuteurInitial(etape) {
  return etape.minuteur ?? dureeEtape(etape) ?? 0
}

/* Encadrés attention d'une étape : le champ dédié, plus les lignes de
   la description qui commencent par « Attention : » (ancienne façon). */
const ATTENTION = /^\s*(?:⚠\s*)?(?:Attention\s*:|Warning:)\s*/i
export function contenuEtape(etape) {
  const lignes = (etape.description || '').split('\n')
  return {
    texte: lignes.filter(l => !ATTENTION.test(l)).join('\n').trim(),
    attentions: [
      ...(etape.attention || '').split('\n').map(l => l.trim()).filter(Boolean),
      ...lignes.filter(l => ATTENTION.test(l)).map(l => l.replace(ATTENTION, '').trim()).filter(Boolean),
    ],
  }
}
