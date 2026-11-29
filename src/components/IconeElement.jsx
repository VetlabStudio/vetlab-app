/* Pastille d'icône d'un élément (recherche, récents, favoris).
   Blanc pour ce qu'on utilise (outils, médicaments), lavande pour ce
   qu'on consulte (protocoles, références). */
const ICONES_TYPES = {
  outil: 'ti-tool',
  medicament: 'ti-pill',
  protocole: 'ti-file-text',
  reference: 'ti-book',
}

export default function IconeElement({ element, taille = 'normale' }) {
  const consulte = ['protocole', 'reference', 'toxique'].includes(element.type)
  return (
    <span className={`icone-element icone-element--${taille}${consulte ? ' icone-element--consulte' : ''}`} aria-hidden="true">
      {element.icone
        ? <img src={element.icone} alt="" />
        : <i className={`ti ${ICONES_TYPES[element.type] || 'ti-point'}`}></i>}
    </span>
  )
}
