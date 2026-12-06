import { t } from '../lib/i18n'
import { titreExact, cheminsTitres } from '../lib/titresPages'
import { categorieDuSlug, ESPECES_EXOTIQUES } from '../lib/especesExotiques'
import { ESPECES_CONFIG } from './especes'

/* Registre des éléments qu'on peut épingler ou retrouver par la recherche.
   - outil : un calculateur ou un outil de travail (clé = id) ;
   - reference : une page à consulter (clé = route) ;
   - protocole et medicament viennent de la base de données. */

// Les 12 outils de la Boîte à outils, dans l'ordre de l'accueil.
export const OUTILS = [
  { id: 'fluido',        label: t('Fluido'),                           icone: '/icone-fluido.svg',     route: '/calculateurs/fluido' },
  { id: 'cri',           label: t('CRI'),                              icone: '/icone-cri.svg',        route: '/calculateurs/cri' },
  { id: 'conversion',    label: t('Conversion'),                       icone: '/icone-conversion.svg', route: '/calculateurs/conversion' },
  { id: 'dilution',      label: t('Dilution\nC1V1-C2V2'),              icone: '/icone-dilution.svg',   route: '/calculateurs/dilution',    pro: true },
  { id: 'rcr',           label: t('RCR\nUrgence'),                     icone: '/icone-ecg.svg',        route: '/calculateurs/rcr' },
  { id: 'mise-bas',      label: t('Date de\nmise bas'),                icone: '/icone-calendrier.svg', route: '/calculateurs/mise-bas',    pro: true },
  { id: 'besoin',        label: t('Besoin\nénergétique'),              icone: '/icone-energie.svg',    route: '/calculateurs/besoin',      pro: true },
  { id: 'transfusion',   label: t('Transfusion\nsanguine'),            icone: '/icone-sang.svg',       route: '/calculateurs/transfusion', pro: true },
  { id: 'toxicite',      label: t('Toxicité\nchocolat'),               icone: '/icone-chocolat.svg',   route: '/calculateurs/toxicite',    pro: true },
  { id: 'tempo',         label: t('Tap BPM'),                          icone: '/icone-tap.svg',        route: '/calculateurs/tempo',       pro: true },
  { id: 'exotiques',     label: t('Exotiques'),                        icone: '/icone-lapin.svg',      route: '/exotiques' },
  { id: 'monitoring',    label: t('Monitoring\nanesthésique'),         icone: '/icone-monitoring.svg', route: '/chirurgie/monitoring',     pro: true },
]

// Outils qu'on peut épingler sans qu'ils soient dans la Boîte à outils.
// La douleur aiguë (des liens vers les grilles externes) reste trouvable par la recherche.
const AUTRES_OUTILS = [
  { id: 'examen-physique', label: t('Examen physique'), icone: '/icone-soins-generaux.svg', route: '/soins-generaux/examen-physique', pro: true },
  { id: 'douleur-aigue', label: t('Évaluation de la\ndouleur aiguë'), icone: '/icone-douleur.svg', route: '/calculateurs/douleur-aigue' },
]

export const TOUS_OUTILS = [...OUTILS, ...AUTRES_OUTILS]

// Sections de références, dans l'ordre de l'accueil.
export const SECTIONS = [
  { id: 'pharmacologie',  label: t('Pharmacologie'),    icone: '/icone-pharmaco.svg',        route: '/drogues' },
  { id: 'laboratoire',    label: t('Laboratoire'),      icone: '/icone-laboratoire.svg',     route: '/labo' },
  { id: 'chirurgie',      label: t('Chirurgie'),        icone: '/icone-chirurgie-ref.svg',   route: '/chirurgie' },
  { id: 'soins-generaux', label: t('Soins\ngénéraux'),  icone: '/icone-soins-generaux.svg',  route: '/soins-generaux' },
  { id: 'toxicologie',    label: t('Toxicologie'),      icone: '/toxico.svg',                route: '/drogues/toxicologie', pro: true },
]

// Pages de référence : tout ce qui vit sous ces préfixes…
const PREFIXES_REFERENCES = ['/drogues', '/labo', '/chirurgie', '/soins-generaux', '/exotiques']
// …sauf les formulaires, les listes personnelles et les outils.
const EXCLUSIONS = [
  /^\/drogues\/(ajouter|mes-drogues|fiche)(\/|$)/,
  /^\/labo\/(nouveau|protocole)(\/|$)/,
  /^\/labo\/radiologie\/charte\/(nouvelle|[^/]+\/modifier)$/,
]

const sansSautDeLigne = texte => texte.replace(/\s*\n\s*/g, ' ')

// Icône d'une référence : celle de sa section.
function iconeReference(route) {
  if (route.startsWith('/drogues/toxicologie')) return '/toxico.svg'
  // Exotiques est maintenant un outil de l'accueil ; un ancien favori garde son icône.
  if (route === '/exotiques') return '/icone-lapin.svg'
  if (route.startsWith('/exotiques/')) {
    const espece = route.split('/')[2]
    return ESPECES_CONFIG[espece]?.icone || '/icone-lapin.svg'
  }
  return SECTIONS.find(s => route === s.route || route.startsWith(s.route + '/'))?.icone || null
}

// Titre d'une référence ; les pages d'espèce exotique se nomment d'après l'espèce.
function titreReference(route) {
  const exo = route.match(/^\/exotiques\/([^/]+)(?:\/(medicaments|valeurs))?(?:\/([^/]+))?$/)
  if (exo) {
    const espece = ESPECES_CONFIG[exo[1]]?.label
    if (!espece) return null
    if (exo[2] === 'valeurs') return t('{espece} : valeurs de référence', { espece })
    if (exo[2] === 'medicaments' && !exo[3]) return t('{espece} : médicaments', { espece })
    if (exo[2] === 'medicaments') {
      const categorie = categorieDuSlug(exo[3])
      return categorie ? t('{espece} : {categorie}', { espece, categorie: t(categorie) }) : null
    }
    return espece
  }
  return titreExact(route)
}

// Élément épinglable de la page à cette adresse, ou null.
export function elementDeChemin(pathname, search = '') {
  const proto = pathname.match(/^\/labo\/protocole\/([^/]+)$/)
  if (proto) {
    const type = new URLSearchParams(search).get('type') === 'user' ? 'perso' : 'base'
    return { type: 'protocole', cle: `${type}:${proto[1]}`, route: `${pathname}?type=${type === 'perso' ? 'user' : 'base'}` }
  }
  const fiche = pathname.match(/^\/drogues\/fiche\/([^/]+)$/)
  if (fiche) return { type: 'medicament', cle: fiche[1], route: pathname }

  const outil = TOUS_OUTILS.find(o => o.route === pathname)
  if (outil) return { type: 'outil', cle: outil.id, route: pathname }

  const estReference = PREFIXES_REFERENCES.some(p => pathname === p || pathname.startsWith(p + '/'))
    && !EXCLUSIONS.some(r => r.test(pathname))
  if (estReference && titreReference(pathname)) return { type: 'reference', cle: pathname, route: pathname }
  return null
}

/* Affichage d'un outil ou d'une référence : { titre, icone, route, pro }.
   Les protocoles et médicaments passent par lib/favoris (base de données). */
export function detailStatique(type, cle) {
  if (type === 'outil') {
    const o = TOUS_OUTILS.find(x => x.id === cle)
    return o && { titre: sansSautDeLigne(o.label), icone: o.icone, route: o.route, pro: !!o.pro }
  }
  if (type === 'reference') {
    const titre = titreReference(cle)
    const section = SECTIONS.find(s => s.route === cle)
    return titre && { titre: section ? sansSautDeLigne(section.label) : titre, icone: iconeReference(cle), route: cle, pro: !!section?.pro }
  }
  return null
}

// Références offertes par la recherche : les sections et les pages nommées.
export function referencesRecherche() {
  return [...cheminsTitres(), ...ESPECES_EXOTIQUES.map(e => `/exotiques/${e}`)]
    .filter(route => elementDeChemin(route)?.type === 'reference')
    .map(route => ({ type: 'reference', cle: route, ...detailStatique('reference', route) }))
}

export const LIBELLES_TYPES = {
  outil: t('Outil'),
  medicament: t('Médicament'),
  protocole: t('Protocole'),
  reference: t('Référence'),
}

