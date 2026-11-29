import { useNavigate, useLocation } from 'react-router-dom'
import { useContext } from 'react'
import { TitreContext, NavGuardContext } from '../context/NavigationContext'
import { titrePage } from '../lib/titresPages'
import { t } from '../lib/i18n'

export default function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  const { titreCustom } = useContext(TitreContext)
  const { demanderConfirmation } = useContext(NavGuardContext)

  if (location.pathname === '/accueil') return null

  const titre = titreCustom || titrePage(location.pathname)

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
    </header>
  )
}
