import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProfil } from '../context/ProfilContext'
import { t } from '../lib/i18n'
import { useFavoris, reordonnerFavoris } from '../lib/favoris'
import { ESPECES_CONFIG } from '../data/especes'
import EtoileFavori from '../components/EtoileFavori'
import IconeElement from '../components/IconeElement'
import PopupPro from '../components/PopupPro'

/* Onglet Favoris : les éléments épinglés, rangés par catégorie.
   Les outils, protocoles et références s'affichent aussi sur l'accueil
   (8 au plus, dans l'ordre des sections) ; les médicaments, ici seulement.
   « Réordonner » déplace avec des flèches à l'intérieur de chaque
   catégorie ; l'ordre est enregistré avec « Terminé ». */

/* Espèces d'un médicament, pour l'étiquette à côté de son nom :
   « Chien, Chat », ou « Lapin » pour une fiche d'exotique. Au-delà de
   deux espèces : « Chien, Chat +2 ». */
function libelleEspeces(especes = []) {
  const noms = especes.map(e => ESPECES_CONFIG[e]?.label || e)
  if (noms.length <= 2) return noms.join(', ')
  return `${noms.slice(0, 2).join(', ')} +${noms.length - 2}`
}

const CATEGORIES = [
  { type: 'outil',      titre: t('Outils') },
  { type: 'medicament', titre: t('Médicaments') },
  { type: 'protocole',  titre: t('Protocoles') },
  { type: 'reference',  titre: t('Références') },
]

export default function Favoris() {
  const navigate = useNavigate()
  const { estPro } = useProfil()
  const { statut, elements } = useFavoris()
  const [ordre, setOrdre] = useState(null) // clés pendant le réordonnancement
  const [proOuvert, setProOuvert] = useState(false)
  const [erreur, setErreur] = useState('')

  const enReordre = ordre !== null
  const liste = enReordre
    ? ordre.map(cle => elements.find(e => e.cle === cle)).filter(Boolean)
    : elements
  const groupes = CATEGORIES
    .map(c => ({ ...c, elements: liste.filter(e => e.type === c.type) }))
    .filter(g => g.elements.length)

  // Échange un élément avec son voisin de la même catégorie.
  function deplacer(groupe, index, sens) {
    const voisin = groupe.elements[index + sens]
    if (!voisin) return
    const a = ordre.indexOf(groupe.elements[index].cle)
    const b = ordre.indexOf(voisin.cle)
    const suivant = [...ordre]
    ;[suivant[a], suivant[b]] = [suivant[b], suivant[a]]
    setOrdre(suivant)
  }

  async function terminer() {
    // Enregistré catégorie par catégorie, dans l'ordre des sections.
    const cles = CATEGORIES.flatMap(c => ordre.filter(cle => elements.find(e => e.cle === cle)?.type === c.type))
    setOrdre(null)
    const ok = await reordonnerFavoris(cles)
    setErreur(ok ? '' : t('Le nouvel ordre n\'a pas pu être enregistré.'))
  }

  function ouvrir(element) {
    if (element.pro && !estPro) { setProOuvert(true); return }
    navigate(element.route)
  }

  if (statut !== 'pret' && !elements.length) {
    return <div className="admin-loading">{t('Chargement...')}</div>
  }

  return (
    <div className="fav-page">
      {elements.length === 0 ? (
        <div className="fav-vide">
          <i className="ti ti-star" aria-hidden="true"></i>
          <p className="fav-vide-titre">{t('Aucun favori pour l\'instant')}</p>
          <p>{t('Touche l\'étoile en haut d\'un outil, d\'une fiche de médicament, d\'un protocole ou d\'une référence pour l\'épingler ici. Les outils, protocoles et références épinglés s\'affichent aussi sur l\'accueil.')}</p>
          <button type="button" className="fav-bouton" onClick={() => navigate('/recherche')}>
            <i className="ti ti-search" aria-hidden="true"></i>
            {t('Rechercher')}
          </button>
        </div>
      ) : (
        <>
          <div className="fav-entete">
            <p className="fav-note">{t('Les outils, protocoles et références s\'affichent aussi sur l\'accueil, 8 au maximum.')}</p>
            {elements.length > 1 && (enReordre
              ? <button type="button" className="rech-lien" onClick={terminer}>{t('Terminé')}</button>
              : <button type="button" className="rech-lien" onClick={() => setOrdre(elements.map(e => e.cle))}>{t('Réordonner')}</button>)}
          </div>
          {erreur && <p className="form-erreur" role="alert">{erreur}</p>}

          {groupes.map(g => (
            <section key={g.type} className="rech-groupe fav-groupe">
              <div className="rech-groupe-entete">
                <h2>{g.titre}</h2>
                <span className="rech-type">{g.elements.length}</span>
              </div>
              <ol className="rech-liste">
                {g.elements.map((e, i) => (
                  <li key={e.cle} className="rech-ligne">
                    <button type="button" className="rech-ligne-bouton" onClick={() => !enReordre && ouvrir(e)} disabled={enReordre}>
                      <IconeElement element={e} />
                      <span className="rech-ligne-texte fav-ligne-texte">
                        <span className="rech-ligne-titre">{e.titre}</span>
                        {e.type === 'medicament' && e.especes?.length > 0 && (
                          <span className="fav-espece" title={e.especes.map(x => ESPECES_CONFIG[x]?.label || x).join(', ')}>
                            {libelleEspeces(e.especes)}
                          </span>
                        )}
                      </span>
                    </button>
                    {enReordre ? (
                      <span className="fav-fleches">
                        <button type="button" onClick={() => deplacer(g, i, -1)} disabled={i === 0} aria-label={t('Monter {nom}', { nom: e.titre })}>
                          <i className="ti ti-arrow-up" aria-hidden="true"></i>
                        </button>
                        <button type="button" onClick={() => deplacer(g, i, 1)} disabled={i === g.elements.length - 1} aria-label={t('Descendre {nom}', { nom: e.titre })}>
                          <i className="ti ti-arrow-down" aria-hidden="true"></i>
                        </button>
                      </span>
                    ) : (
                      <EtoileFavori element={{ ...e.ligne, type: e.type }} titre={e.titre} />
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </>
      )}
      {proOuvert && <PopupPro onClose={() => setProOuvert(false)} />}
    </div>
  )
}
