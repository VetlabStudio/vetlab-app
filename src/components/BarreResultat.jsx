import { useEffect, useState } from 'react'
import { t } from '../lib/i18n'

/* Rappel du résultat en bas de l'écran, au-dessus de la barre de
   navigation, tant que la carte du résultat n'est pas à l'écran.
   Un toucher ramène à la carte. Sert à tous les outils de calcul. */
export default function BarreResultat({ cible, etiquette, valeur }) {
  const [carteVisible, setCarteVisible] = useState(false)
  const actif = Boolean(valeur)

  useEffect(() => {
    const carte = cible.current
    if (!carte) return
    // La partie cachée par la barre du bas ne compte pas comme visible.
    const obs = new IntersectionObserver(([e]) => setCarteVisible(e.isIntersecting), { threshold: 0.2, rootMargin: '0px 0px -120px 0px' })
    obs.observe(carte)
    return () => obs.disconnect()
  }, [cible, actif])

  // La hauteur de la barre de navigation varie selon l'appareil.
  useEffect(() => {
    const nav = document.querySelector('.bottom-nav-v2, .bottom-nav')
    if (!nav) return
    const majHauteur = () => document.documentElement.style.setProperty('--fluido-nav-h', `${nav.offsetHeight}px`)
    majHauteur()
    const observateur = new ResizeObserver(majHauteur)
    observateur.observe(nav)
    return () => observateur.disconnect()
  }, [])

  if (!actif || carteVisible) return null

  return (
    <button type="button" className="outil-barre" onClick={() => cible.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
      <span className="outil-barre-textes">
        <span className="outil-barre-etiquette">{etiquette}</span>
        <span className="outil-barre-valeur">{valeur}</span>
      </span>
      <span className="outil-barre-voir">{t('Voir')}<i className="ti ti-chevron-down" aria-hidden="true"></i></span>
    </button>
  )
}
