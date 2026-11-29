import { useNavigate, useLocation } from 'react-router-dom'
import { useContext, useEffect } from 'react'
import { TitreContext, NavGuardContext } from '../context/NavigationContext'
import { titrePage } from '../lib/titresPages'
import { t } from '../lib/i18n'
import { elementDeChemin } from '../data/registre'
import { noterRecent } from '../lib/recents'
import EtoileFavori from './EtoileFavori'

export default function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  const { titreCustom } = useContext(TitreContext)
  const { demanderConfirmation } = useContext(NavGuardContext)

  const titre = titreCustom || titrePage(location.pathname)
  const element = elementDeChemin(location.pathname, location.search)

  /* Récents de la recherche : chaque outil, médicament, protocole ou
     référence ouvert, avec le titre affiché (nom du médicament, etc.).
     Une fiche montre d'abord le titre générique, puis le vrai nom quand
     il arrive : on attend ce titre personnalisé. */
  const titreRecent = element && (element.type === 'medicament' || element.type === 'protocole') ? titreCustom : titre
  useEffect(() => {
    if (element && titreRecent) noterRecent({ ...element, titre: titreRecent })
  }, [element?.route, element?.type, element?.cle, titreRecent]) // eslint-disable-line react-hooks/exhaustive-deps

  // Ces pages ont leur propre en-tête (bandeau de l'accueil, recherche, bandeau de l'équipe).
  if (['/accueil', '/recherche', '/equipe'].includes(location.pathname)) return null

  // Formulaires qui se ferment avec un X plutôt qu'une flèche de retour.
  const fermeture = ['/drogues/ajouter'].includes(location.pathname)
  const pagesMenu = ['/sources-references', '/disclaimer', '/politique-confidentialite', '/termes-services', '/aide', '/profil', '/abonnement']
  const retour = () => {
    demanderConfirmation(() => {
      if (location.pathname === '/menu') navigate('/accueil')
      else if (pagesMenu.includes(location.pathname)) navigate('/menu')
      else navigate(-1)
    })
  }

  return (
    <header className="header">
      <button className="header-back" onClick={retour} aria-label={fermeture ? t('Fermer') : t('Retour')}>
        <i className={`ti ${fermeture ? 'ti-x' : 'ti-arrow-left'}`} aria-hidden="true"></i>
      </button>
      <h1 className="header-titre">{titre}</h1>
      {element && (
        <EtoileFavori element={element} titre={titre} className="header-favori" />
      )}
    </header>
  )
}
