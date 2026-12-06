import { t } from '../lib/i18n'
import { couleurCoin, couleurTexte, nomEtiquette, dateRelative } from '../lib/notes'
import PastilleMembre from './PastilleMembre'

/* Carte d'une note (notes personnelles et babillard) : carte blanche,
   bande de la couleur de l'étiquette sur le côté gauche, nom de
   l'étiquette en pastille sous le titre.
   rendu : affichage du texte (mentions en couleur au babillard).
   pied : remplace la date seule (ex. « Marie · Il y a 2 jours »).
   epinglee : petite punaise avant le pied.
   auteur ({ id, nom, avatarUrl }) : message du babillard, avec la pastille
   et le nom en haut, la date à droite ; nouveau : point violet. */
export default function CarteNote({ note, carte, onOuvrir, rendu, pied, epinglee = false, attenuee = false, auteur = null, nouveau = false }) {
  const nom = nomEtiquette(note)
  const coin = couleurCoin(note, carte)
  return (
    <button
      type="button"
      className={`nt-carte${coin ? ' nt-carte--coin' : ''}${attenuee ? ' nt-carte--attenuee' : ''}${auteur ? ' nt-carte--message' : ''}`}
      style={coin ? { '--nt-coin': coin } : undefined}
      onClick={() => onOuvrir(note)}
    >
      {auteur && (
        <span className="nt-carte-auteur">
          {nouveau && <span className="nt-nouveau" aria-label={t('Nouveau')}></span>}
          <PastilleMembre userId={auteur.id} nom={auteur.nom} avatarUrl={auteur.avatarUrl} taille={26} />
          <span className="nt-carte-auteur-nom">{auteur.nom}</span>
          {epinglee && <i className="ti ti-pin" aria-label={t('Épinglée')}></i>}
          <span className="nt-carte-auteur-date">{dateRelative(note.created_at)}</span>
        </span>
      )}
      <span className={`nt-carte-titre${note.titre ? '' : ' nt-carte-titre--vide'}`}>{note.titre || t('Sans titre')}</span>
      {nom && <span className="nt-carte-etiquette" style={{ color: couleurTexte(coin) }}>{nom}</span>}
      {note.contenu && <span className="nt-carte-texte">{rendu ? rendu(note.contenu) : note.contenu}</span>}
      {!auteur && (
        <span className="nt-carte-date">
          {epinglee && <i className="ti ti-pin" aria-label={t('Épinglée')}></i>}
          {pied || dateRelative(note.updated_at || note.created_at)}
        </span>
      )}
    </button>
  )
}

/* Grille décalée sur deux colonnes : chaque note va dans la colonne la
   moins haute, ce qui garde l'ordre de lecture (gauche, droite, puis en
   descendant) sans laisser de trou sous une note courte. */
function hauteurEstimee(note) {
  const titre = Math.ceil(((note.titre || '').length || 10) / 16)
  const texte = Math.min(6, Math.ceil((note.contenu || '').length / 24))
  return 50 + titre * 20 + texte * 18 + (nomEtiquette(note) ? 22 : 0)
}

export function GrilleNotes({ notes, rendreCarte }) {
  const colonnes = [[], []]
  const hauteurs = [0, 0]
  for (const n of notes) {
    const c = hauteurs[0] <= hauteurs[1] ? 0 : 1
    colonnes[c].push(n)
    hauteurs[c] += hauteurEstimee(n)
  }
  return (
    <div className="nt-grille">
      {colonnes.map((col, i) => (
        <div key={i} className="nt-colonne">{col.map(rendreCarte)}</div>
      ))}
    </div>
  )
}
