import { useEffect } from 'react'
import { t } from '../lib/i18n'

/* Tiroir qui monte du bas de l'écran : poignée, titre, X.
   Règle de l'app : un tiroir quand le choix a besoin de structure
   (groupes, icônes, longue liste) ; des puces ouvertes sur place pour
   des mots courts ; un accordéon pour du texte long.
   Se ferme en touchant à côté, avec le X ou avec Échap. */
export default function Tiroir({ titre, onFermer, className = '', children }) {
  useEffect(() => {
    const touche = e => { if (e.key === 'Escape') onFermer() }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [onFermer])

  return (
    <div className="fluido-sheet-overlay" onClick={onFermer}>
      <div
        className={`fluido-sheet tiroir ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tiroir-titre"
        onClick={e => e.stopPropagation()}
      >
        <div className="fluido-sheet-poignee"></div>
        <div className="tiroir-entete">
          <h2 id="tiroir-titre">{titre}</h2>
          <button type="button" className="tiroir-fermer" onClick={onFermer} aria-label={t('Fermer')}>
            <i className="ti ti-x" aria-hidden="true"></i>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
