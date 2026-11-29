import { t, tn, locale } from './i18n'
import { cleRecherche } from './recherche'

/* Couleurs des notes personnelles.
   La couleur suit l'étiquette : toutes les notes « Ajout » ont la même
   couleur, ce qui permet de reconnaître l'étiquette d'un coup d'œil.
   Une note sans étiquette a la couleur du papier.
   On peut quand même choisir une couleur à la main (menu « … ») : elle
   est alors gardée telle quelle, même si elle ne suit plus l'étiquette.

   Dans la base (notes.couleur) :
   - une couleur de PALETTE écrite en majuscules = choisie à la main ;
   - la même en minuscules = couleur automatique de l'étiquette, gardée
     dans la note : c'est ce qui fixe la couleur d'une étiquette, pour
     qu'elle ne change pas quand on crée ou déplace d'autres notes ;
   - toute autre valeur (vide, ancienne palette) = automatique aussi. */

/* hex : la couleur du coin plié et des pastilles.
   texte : la même, foncée, pour écrire le nom de l'étiquette (lisible sur
   la carte crème, contraste d'au moins 4,5:1). */
export const PALETTE = [
  { id: 'menthe',    nom: 'Menthe',    hex: '#8EE0C2', texte: '#1D7556' },
  { id: 'citron',    nom: 'Citron',    hex: '#F7E76B', texte: '#73620A' },
  { id: 'lavande',   nom: 'Lavande',   hex: '#C1A8F2', texte: '#6643BF' },
  { id: 'pervenche', nom: 'Pervenche', hex: '#9FBDF7', texte: '#2F55B5' },
  { id: 'corail',    nom: 'Corail',    hex: '#FFB199', texte: '#AD4427' },
  { id: 'rose',      nom: 'Rose',      hex: '#F7A8CF', texte: '#A3386F' },
]
export const PAPIER = '#F1EEE8'

// Ordre d'attribution aux étiquettes, de la plus ancienne à la plus récente.
const ORDRE_ETIQUETTES = ['pervenche', 'citron', 'menthe', 'lavande', 'corail', 'rose']
  .map(id => PALETTE.find(c => c.id === id).hex)

// Valeur enregistrée pour « suivre l'étiquette ».
export const COULEUR_AUTO = ''

export function estCouleurManuelle(couleur) {
  return !!couleur && PALETTE.some(c => c.hex === couleur)
}

// Couleur automatique gardée dans la note (minuscules), sinon null.
function couleurAutoGardee(couleur) {
  return couleur && PALETTE.some(c => c.hex.toLowerCase() === couleur) ? couleur.toUpperCase() : null
}

export const nomEtiquette = note => (note.categorie || '').trim()

/* Couleur de chaque étiquette : Map nom → couleur.
   1. Une étiquette prend la couleur gardée dans ses notes (la plus fréquente).
   2. Les autres (notes d'avant ce système) reçoivent, dans l'ordre de leur
      première utilisation, les couleurs que les premières n'utilisent pas. */
export function couleursEtiquettes(notes) {
  const gardees = new Map()
  const premiere = new Map()
  for (const n of notes) {
    const nom = nomEtiquette(n)
    if (!nom) continue
    const date = n.created_at || n.updated_at || ''
    if (!premiere.has(nom) || date < premiere.get(nom)) premiere.set(nom, date)
    const c = couleurAutoGardee(n.couleur)
    if (c) {
      const compte = gardees.get(nom) || new Map()
      compte.set(c, (compte.get(c) || 0) + 1)
      gardees.set(nom, compte)
    }
  }
  const carte = new Map()
  for (const [nom, compte] of gardees) {
    carte.set(nom, [...compte].sort((a, b) => b[1] - a[1])[0][0])
  }
  const restantes = [...premiere.keys()]
    .filter(nom => !carte.has(nom))
    .sort((a, b) => premiere.get(a).localeCompare(premiere.get(b)) || a.localeCompare(b))
  for (const nom of restantes) carte.set(nom, prochaineCouleur(carte))
  return carte
}

// Première couleur de l'ordre d'attribution qu'aucune étiquette n'a encore.
export function prochaineCouleur(carte) {
  const prises = new Set(carte.values())
  return ORDRE_ETIQUETTES.find(c => !prises.has(c)) || ORDRE_ETIQUETTES[carte.size % ORDRE_ETIQUETTES.length]
}

// Couleur à afficher pour une note (ou des valeurs en cours d'édition).
export function couleurNote(note, carte) {
  if (estCouleurManuelle(note.couleur)) return note.couleur
  const nom = nomEtiquette(note)
  if (!nom) return PAPIER
  return carte.get(nom) || prochaineCouleur(carte)
}

// Version foncée d'une couleur de la palette, pour du texte.
export function couleurTexte(hex) {
  return PALETTE.find(c => c.hex.toLowerCase() === (hex || '').toLowerCase())?.texte || 'var(--text-hint)'
}

/* Couleur du coin plié d'une carte : celle de la note, ou aucune pour une
   note sans étiquette ni couleur choisie (couleur du papier). */
export function couleurCoin(note, carte) {
  const c = couleurNote(note, carte)
  return c === PAPIER ? null : c
}

// Valeur à enregistrer dans notes.couleur.
export function couleurAEnregistrer(valeurs, carte) {
  if (estCouleurManuelle(valeurs.couleur)) return valeurs.couleur
  return nomEtiquette(valeurs) ? couleurNote(valeurs, carte).toLowerCase() : COULEUR_AUTO
}

// Étiquette existante qui ressemble à ce nom (accents, majuscules, espaces), sinon null.
export function etiquetteSemblable(nom, etiquettes) {
  const cle = cleRecherche(nom)
  return etiquettes.find(e => cleRecherche(e) === cle) || null
}

function joursDepuis(iso) {
  const d = new Date(iso)
  const auj = new Date()
  const debut = x => new Date(x.getFullYear(), x.getMonth(), x.getDate())
  return Math.round((debut(auj) - debut(d)) / 86400000)
}

function dateCourte(iso) {
  const d = new Date(iso)
  const memeAnnee = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString(locale, memeAnnee ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
}

// « Aujourd'hui », « Hier », « Il y a 3 jours », puis la date (« 10 nov. »).
export function dateRelative(iso) {
  if (!iso) return ''
  const j = joursDepuis(iso)
  if (j <= 0) return t('Aujourd\'hui')
  if (j === 1) return t('Hier')
  if (j < 7) return tn(j, 'Il y a {n} jour', 'Il y a {n} jours')
  return dateCourte(iso)
}

// Même chose pour l'éditeur : « Modifiée il y a 2 jours ».
export function dateModification(iso) {
  if (!iso) return ''
  const j = joursDepuis(iso)
  if (j <= 0) return t('Modifiée aujourd\'hui')
  if (j === 1) return t('Modifiée hier')
  if (j < 7) return tn(j, 'Modifiée il y a {n} jour', 'Modifiée il y a {n} jours')
  return t('Modifiée le {date}', { date: dateCourte(iso) })
}
