/* Clé de recherche permissive : sans accents, sans majuscules, sans
   espaces ni traits d'union. « melanie » trouve « Mélanie »,
   « jeanmax » trouve « Jean-Maxime », « cefalexine » trouve « Céfalexine »,
   « oeufs » trouve « Œufs » (les ligatures œ et æ ne se décomposent pas). */
export function cleRecherche(texte) {
  return (texte || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[\s'’-]/g, '')
}

// Vrai si `texte` contient `recherche` selon la clé permissive.
export function correspond(texte, recherche) {
  return cleRecherche(texte).includes(cleRecherche(recherche))
}
