import { useState } from 'react'
import { useProfil } from '../context/ProfilContext'
import { useFavoris, basculerFavori } from '../lib/favoris'
import { t } from '../lib/i18n'
import PopupPro from './PopupPro'

/* Étoile pour épingler un élément dans les favoris.
   element : { type, cle } ou { type: 'medicament', medicament_id | custom_medicament_id }.
   Épingler demande le forfait Pro (règle de la table favoris) : sans
   Pro, l'étoile ouvre la fenêtre Pro. Un favori déjà là peut toujours
   être retiré. */
export default function EtoileFavori({ element, titre, className = '' }) {
  const { estPro } = useProfil()
  const { estFavori } = useFavoris()
  const [proOuvert, setProOuvert] = useState(false)
  const [erreur, setErreur] = useState(false)
  const actif = estFavori(element)

  async function basculer(e) {
    e.stopPropagation()
    e.preventDefault()
    if (!actif && !estPro) { setProOuvert(true); return }
    setErreur(false)
    const ok = await basculerFavori(element)
    if (!ok) setErreur(true)
  }

  const nom = titre ? ` : ${titre}` : ''
  return (
    <>
      <button
        type="button"
        className={`etoile-favori${actif ? ' actif' : ''}${erreur ? ' erreur' : ''} ${className}`}
        aria-pressed={actif}
        aria-label={(actif ? t('Retirer des favoris') : t('Ajouter aux favoris')) + nom}
        title={erreur ? t('Le favori n\'a pas pu être enregistré.') : (actif ? t('Retirer des favoris') : t('Ajouter aux favoris'))}
        onClick={basculer}
      >
        {/* Dessinée ici : la police d'icônes n'a pas d'étoile pleine. */}
        <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
          <path
            d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z"
            fill={actif ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {proOuvert && <PopupPro onClose={() => setProOuvert(false)} />}
    </>
  )
}
