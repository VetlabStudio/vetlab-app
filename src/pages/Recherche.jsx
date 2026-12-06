import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useProfil } from '../context/ProfilContext'
import { t } from '../lib/i18n'
import { ESPECES_CONFIG, libelleEspeces } from '../data/especes'
import { correspond, cleRecherche } from '../lib/recherche'
import { estExotiqueSeulement } from '../lib/especesExotiques'
import { chargerProtocolesLabo } from '../lib/protocolesLabo'
import { useRecents, effacerRecents } from '../lib/recents'
import { TOUS_OUTILS, LIBELLES_TYPES, referencesRecherche, detailStatique } from '../data/registre'
import EtoileFavori from '../components/EtoileFavori'
import IconeElement from '../components/IconeElement'
import PopupPro from '../components/PopupPro'

/* Recherche plein écran : outils, médicaments, toxiques, protocoles et références.
   Avant de taper : les 5 derniers éléments ouverts (lib/recents).
   La recherche ignore accents, majuscules et traits d'union. */

const MAX_PAR_GROUPE = 20
const TAILLE_PAGE = 1000

// Supabase renvoie au plus 1 000 lignes par requête : on lit par pages.
async function toutLire(requete) {
  let tout = []
  for (let debut = 0; ; debut += TAILLE_PAGE) {
    const { data, error } = await requete().range(debut, debut + TAILLE_PAGE - 1)
    if (error || !data) break
    tout = tout.concat(data)
    if (data.length < TAILLE_PAGE) break
  }
  return tout
}

// Catalogue gardé le temps de la session : la recherche se rouvre sans attente.
let catalogueCache = null

async function chargerCatalogue({ estEquipe, teamId }) {
  const cleCache = `${estEquipe}:${teamId}`
  if (catalogueCache?.cle === cleCache) return catalogueCache.donnees
  const { data: { user } } = await supabase.auth.getUser()
  const champs = 'id, nom, categorie, especes'
  const [meds, custom, protocoles] = await Promise.all([
    toutLire(() => supabase.from('medicaments').select(champs).order('nom')),
    toutLire(() => estEquipe && teamId
      ? supabase.from('medicaments_custom').select(champs).eq('equipe_id', teamId).order('nom')
      : supabase.from('medicaments_custom').select(champs).eq('user_id', user?.id).order('nom')),
    chargerProtocolesLabo(null, { estEquipe, teamId }).catch(() => []),
  ])
  const donnees = {
    // Comme dans Pharmacologie : les fiches réservées aux exotiques vivent dans Exotiques.
    medicaments: [...meds, ...custom]
      .filter(m => !estExotiqueSeulement(m.especes))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      .map(m => ({
        type: 'medicament', cle: m.id, titre: m.nom, detail: m.categorie ? t(m.categorie) : '',
        especes: m.especes || [],
        route: `/drogues/fiche/${m.id}`,
      })),
    protocoles: protocoles.map(p => ({
      type: 'protocole', cle: `${p.type === 'user' ? 'perso' : 'base'}:${p.id}`, titre: p.titre,
      route: `/labo/protocole/${p.id}?type=${p.type}`,
    })),
  }
  catalogueCache = { cle: cleCache, donnees }
  return donnees
}

/* Toxiques de la section Toxicologie : données chargées seulement quand
   la recherche s'ouvre. Un résultat ouvre directement la fiche.
   Pas d'étoile : la table des favoris ne prévoit pas encore ce type. */
let toxiquesCache = null
async function chargerToxiques() {
  if (toxiquesCache) return toxiquesCache
  const { tousLesToxiques, CATEGORIES_AGENTS } = await import('../data/toxicologie')
  toxiquesCache = tousLesToxiques().map(x => ({
    type: 'toxique', cle: x.slug, titre: x.titre, motsCles: x.nom, icone: '/toxico.svg', pro: true,
    detail: t(CATEGORIES_AGENTS.find(c => c.id === x.agent)?.label || ''),
    route: `/drogues/toxicologie?fiche=${encodeURIComponent(x.slug)}`,
  }))
  return toxiquesCache
}

const OUTILS_RECHERCHE = TOUS_OUTILS.map(o => ({ type: 'outil', cle: o.id, ...detailStatique('outil', o.id) }))

function Ligne({ element, onOuvrir, droite }) {
  return (
    <li className="rech-ligne">
      <button type="button" className="rech-ligne-bouton" onClick={() => onOuvrir(element)}>
        <IconeElement element={element} />
        <span className="rech-ligne-texte">
          {/* Espèces en étiquette, comme dans les Favoris : distingue deux fiches au même nom. */}
          <span className="rech-ligne-titre-rangee">
            <span className="rech-ligne-titre">{element.titre}</span>
            {element.type === 'medicament' && element.especes?.length > 0 && (
              <span className="fav-espece" title={element.especes.map(x => ESPECES_CONFIG[x]?.label || x).join(', ')}>
                {libelleEspeces(element.especes)}
              </span>
            )}
          </span>
          {element.detail && <span className="rech-ligne-detail">{element.detail}</span>}
        </span>
      </button>
      {droite}
    </li>
  )
}

export default function Recherche() {
  const navigate = useNavigate()
  const { estPro, estEquipe, teamId } = useProfil()
  const recents = useRecents()
  const [texte, setTexte] = useState('')
  const [catalogue, setCatalogue] = useState(null)
  const [toxiques, setToxiques] = useState(toxiquesCache)
  const [proOuvert, setProOuvert] = useState(false)

  useEffect(() => {
    let actif = true
    chargerCatalogue({ estEquipe, teamId }).then(c => { if (actif) setCatalogue(c) })
    chargerToxiques().then(x => { if (actif) setToxiques(x) }).catch(() => { if (actif) setToxiques([]) })
    return () => { actif = false }
  }, [estEquipe, teamId])

  const references = useMemo(() => referencesRecherche(), [])
  const recherche = texte.trim()

  const groupes = useMemo(() => {
    if (!cleRecherche(recherche)) return []
    const filtrer = liste => liste
      .filter(e => correspond(e.titre, recherche) || (e.motsCles && correspond(e.motsCles, recherche)))
      .slice(0, MAX_PAR_GROUPE)
    return [
      { id: 'outil', titre: t('Outils'), elements: filtrer(OUTILS_RECHERCHE) },
      { id: 'medicament', titre: t('Médicaments'), elements: catalogue ? filtrer(catalogue.medicaments) : null },
      { id: 'toxique', titre: t('Toxicologie'), elements: toxiques ? filtrer(toxiques) : null },
      { id: 'protocole', titre: t('Protocoles'), elements: catalogue ? filtrer(catalogue.protocoles) : null },
      { id: 'reference', titre: t('Références'), elements: filtrer(references) },
    ]
  }, [recherche, catalogue, references, toxiques])

  function ouvrir(element) {
    if (element.pro && !estPro) { setProOuvert(true); return }
    navigate(element.route)
  }

  const resultats = groupes.filter(g => g.elements?.length)
  const enChargement = groupes.some(g => g.elements === null)

  return (
    <div className="rech-page">
      <div className="rech-barre">
        <button type="button" className="rech-retour" onClick={() => navigate(-1)} aria-label={t('Retour')}>
          <i className="ti ti-arrow-left" aria-hidden="true"></i>
        </button>
        <div className="rech-champ">
          <i className="ti ti-search" aria-hidden="true"></i>
          <input
            type="search"
            value={texte}
            onChange={e => setTexte(e.target.value)}
            placeholder={t('Rechercher un outil ou un médicament')}
            aria-label={t('Rechercher')}
            autoFocus
            enterKeyHint="search"
          />
          {texte && (
            <button type="button" className="rech-vider" onClick={() => setTexte('')} aria-label={t('Effacer la recherche')}>
              <i className="ti ti-x" aria-hidden="true"></i>
            </button>
          )}
        </div>
      </div>

      {!recherche && (
        <section className="rech-groupe">
          <div className="rech-groupe-entete">
            <h2>{t('Récents')}</h2>
            {recents.length > 0 && (
              <button type="button" className="rech-lien" onClick={effacerRecents}>{t('Effacer')}</button>
            )}
          </div>
          {recents.length ? (
            <ul className="rech-liste">
              {recents.map(r => (
                <Ligne
                  key={r.route}
                  element={r}
                  onOuvrir={ouvrir}
                  droite={<span className="rech-type">{LIBELLES_TYPES[r.type]}</span>}
                />
              ))}
            </ul>
          ) : (
            <p className="rech-vide">{t('Les outils, médicaments, protocoles et références que tu ouvres s\'afficheront ici.')}</p>
          )}
        </section>
      )}

      {recherche && resultats.map(g => (
        <section key={g.id} className="rech-groupe">
          <div className="rech-groupe-entete"><h2>{g.titre}</h2></div>
          <ul className="rech-liste">
            {g.elements.map(e => (
              <Ligne
                key={`${e.type}:${e.cle}`}
                element={e}
                onOuvrir={ouvrir}
                droite={e.type !== 'toxique' && <EtoileFavori element={e} titre={e.titre} />}
              />
            ))}
          </ul>
        </section>
      ))}

      {recherche && !resultats.length && (
        <p className="rech-vide">
          {enChargement ? t('Recherche en cours...') : t('Aucun résultat pour « {texte} ».', { texte: recherche })}
        </p>
      )}

      {proOuvert && <PopupPro onClose={() => setProOuvert(false)} />}
    </div>
  )
}
