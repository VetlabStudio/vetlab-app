import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import IconesEspeces from '../components/IconesEspeces'
import { useProfil } from '../context/ProfilContext'
import PopupPro from '../components/PopupPro'
import { correspond } from '../lib/recherche'
import { estExotiqueSeulement, NOMS_EXOTIQUES } from '../lib/especesExotiques'
import BadgePro from '../components/BadgePro'
import { t, enAnglais } from '../lib/i18n'
import { ESPECES_CONFIG } from '../data/especes'
import { invaliderFavoris } from '../lib/favoris'

/* Supabase renvoie au plus 1 000 lignes par requête : en mode espèce, on
   lit tout le catalogue par pages, puis on garde les fiches de l'espèce. */
const TAILLE_PAGE = 1000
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

/* Deux usages : une catégorie de Pharmacologie (chien et chat ; les fiches
   réservées aux exotiques n'y paraissent pas), ou une catégorie pour une
   espèce de la section Exotiques (fiches de cette espèce seulement). Sans
   catégorie, la liste d'une espèce montre toutes ses catégories. */
export default function DroguesCategorie({ categorie, espece }) {
  const navigate = useNavigate()
  const [medicaments, setMedicaments] = useState([])
  const [favorisIds, setFavorisIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [recherche, setRecherche] = useState('')
  const [dropdownOuvert, setDropdownOuvert] = useState(false)
  const [sousCategorieFiltree, setSousCategorieFiltree] = useState('Tous')
  const [showProMsg, setShowProMsg] = useState(false)
  const { estPro, estEquipe, teamId, roleEquipe, lectureSeule } = useProfil()

  /* Rechargé quand le profil arrive (clinique) ; « actif » écarte la
     réponse d'un chargement devenu périmé. */
  useEffect(() => {
    let actif = true
    async function chargerDonnees() {
      try {
        const { data: { user } } = await supabase.auth.getUser()

        // Filtre de catégorie s'il y en a une (en mode espèce, le tri par espèce se fait ensuite).
        const parCategorie = q => (categorie ? q.eq('categorie', categorie) : q)
        const [medsLus, { data: favs }, { data: customBasePersonnel }, { data: newMedsPersonnel }] = await Promise.all([
          espece && !categorie
            ? toutLire(() => supabase.from('medicaments').select('*').order('nom', { ascending: true }))
            : supabase.from('medicaments').select('*').eq('categorie', categorie).order('nom', { ascending: true }).then(r => r.data || []),
          supabase.from('favoris').select('medicament_id, custom_medicament_id').eq('user_id', user.id),
          // Overrides personnels de médicaments de base
          parCategorie(supabase.from('medicaments_custom').select('*').eq('user_id', user.id)).not('medicament_id', 'is', null).is('equipe_id', null),
          // Nouveaux médicaments personnels
          parCategorie(supabase.from('medicaments_custom').select('*').eq('user_id', user.id)).is('medicament_id', null).is('equipe_id', null),
        ])
        const meds = medsLus.filter(m => (espece ? m.especes?.includes(espece) : !estExotiqueSeulement(m.especes)))

        // Médicaments d'équipe (visibles par tous les membres)
        let customBaseEquipe = []
        let newMedsEquipe = []
        if (estEquipe && teamId) {
          const [{ data: cbe }, { data: nme }] = await Promise.all([
            parCategorie(supabase.from('medicaments_custom').select('*').eq('equipe_id', teamId)).not('medicament_id', 'is', null),
            parCategorie(supabase.from('medicaments_custom').select('*').eq('equipe_id', teamId)).is('medicament_id', null),
          ])
          customBaseEquipe = cbe || []
          newMedsEquipe = nme || []
        }

        if (!actif) return
        const ids = new Set((favs || []).map(f => f.custom_medicament_id || f.medicament_id).filter(Boolean))
        setFavorisIds(ids)

        // Override équipe prioritaire sur personnel pour un même médicament de base
        const medsAvecCustom = meds.map(m => {
          const customEq = customBaseEquipe.find(c => c.medicament_id === m.id)
          if (customEq) return { ...customEq, estCustom: true, badge: 'equipe' }
          const customPers = (customBasePersonnel || []).find(c => c.medicament_id === m.id)
          if (customPers) return { ...customPers, estCustom: true, badge: 'personnel' }
          return m
        })

        const pourCetteListe = m => (espece ? m.especes?.includes(espece) : !estExotiqueSeulement(m.especes))
        const tries = [
          ...medsAvecCustom,
          ...(newMedsPersonnel || []).filter(pourCetteListe).map(m => ({ ...m, estCustom: true, badge: 'personnel' })),
          ...newMedsEquipe.filter(pourCetteListe).map(m => ({ ...m, estCustom: true, badge: 'equipe' })),
        ].sort((a, b) => {
          const aFav = ids.has(a.id)
          const bFav = ids.has(b.id)
          if (aFav && !bFav) return -1
          if (!aFav && bFav) return 1
          return a.nom.localeCompare(b.nom)
        })

        setMedicaments(tries)
      } catch (err) {
        console.error('Erreur chargement:', err)
      } finally {
        if (actif) setLoading(false)
      }
    }
    chargerDonnees()
    return () => { actif = false }
  }, [categorie, espece, estEquipe, teamId])

  async function toggleFavori(medicamentId, estCustom = false) {
  const { data: { user } } = await supabase.auth.getUser()
  const estFavori = favorisIds.has(medicamentId)

  if (estFavori) {
    await supabase.from('favoris').delete()
      .eq('user_id', user.id)
      .eq(estCustom ? 'custom_medicament_id' : 'medicament_id', medicamentId)
    setFavorisIds(prev => {
      const next = new Set(prev)
      next.delete(medicamentId)
      return next
    })
    invaliderFavoris()
  } else {
    await supabase.from('favoris').insert({
      user_id: user.id,
      ...(estCustom
        ? { custom_medicament_id: medicamentId }
        : { medicament_id: medicamentId }),
    })
    setFavorisIds(prev => new Set([...prev, medicamentId]))
    invaliderFavoris()
  }

    setMedicaments(prev => [...prev].sort((a, b) => {
      const newIds = new Set(favorisIds)
      if (estFavori) newIds.delete(medicamentId)
      else newIds.add(medicamentId)
      const aFav = newIds.has(a.id)
      const bFav = newIds.has(b.id)
      if (aFav && !bFav) return -1
      if (!aFav && bFav) return 1
      return a.nom.localeCompare(b.nom)
    }))
  }

  // Filtres : sous-catégories dans une catégorie, catégories dans une espèce sans catégorie.
  const groupesDe = m => (espece && !categorie ? [m.categorie].filter(Boolean) : (m.sous_categories || []))
  const sousCats = ['Tous', ...new Set(medicaments.flatMap(groupesDe))]

  // Filtrer par recherche et sous-catégorie
  const medsFiltres = medicaments.filter(m => {
    const matchRecherche = correspond(m.nom, recherche)
    const matchSousCat = sousCategorieFiltree === 'Tous' || groupesDe(m).includes(sousCategorieFiltree)
    return matchRecherche && matchSousCat
  })

  return (
    <div className="drogues-page">

      {/* ─── RECHERCHE ──────────────────────── */}
<div className="champ" style={{ position: 'relative', zIndex: 10 }}>
  <div className="recherche-wrapper">
    <i className="ti ti-search recherche-icone"></i>
    <input
      type="text"
      className="recherche-input"
      placeholder={t('Rechercher un médicament...')}
      value={recherche}
      onChange={e => {
        setRecherche(e.target.value)
        setDropdownOuvert(true)
      }}
      onFocus={() => setDropdownOuvert(true)}
      onBlur={() => setTimeout(() => setDropdownOuvert(false), 150)}
    />
    {recherche && (
      <button className="recherche-clear" onClick={() => {
        setRecherche('')
        setDropdownOuvert(false)
      }}>
        <i className="ti ti-x"></i>
      </button>
    )}
  </div>

  {dropdownOuvert && recherche.length > 0 && (
    <div className="recherche-dropdown">
      {medsFiltres.length > 0 ? medsFiltres.map(m => (
        <div
  key={m.id}
  className="recherche-item"
  onClick={() => {
    navigate(`/drogues/fiche/${m.id}`)
    setRecherche('')
    setDropdownOuvert(false)
  }}
>
  <span className="recherche-item-nom">{m.nom}</span>
  <span className="recherche-cat">
    {[m.especes?.map(e => ESPECES_CONFIG[e]?.label || e).join(' / '), m.sous_categories?.map(s => t(s)).join(', ')].filter(Boolean).join(' · ')}
  </span>
</div>
      )) : (
        <div className="recherche-item recherche-vide">{t('Aucun résultat')}</div>
      )}
    </div>
  )}
</div>

      {/* ─── FILTRES SOUS-CATÉGORIES ─────────── */}
      {sousCats.length > 2 && (
        <div className="drogues-filtres">
          {sousCats.map(sc => (
            <button
              key={sc}
              className={`drogues-filtre-btn ${sousCategorieFiltree === sc ? 'actif' : ''}`}
              onClick={() => setSousCategorieFiltree(sc)}
            >
              {t(sc)}
            </button>
          ))}
        </div>
      )}

      {/* ─── LISTE ──────────────────────────── */}
      {loading ? (
        <div className="admin-loading">{t('Chargement...')}</div>
      ) : (
        <div className="drogues-liste">
          {medsFiltres.length === 0 ? (
            <div className="admin-vide">
              {espece && medicaments.length === 0
                ? t(categorie ? "Aucun médicament pour {le} dans cette catégorie pour l'instant." : "Aucun médicament pour {le} pour l'instant.",
                  { le: enAnglais ? NOMS_EXOTIQUES[espece]?.en : NOMS_EXOTIQUES[espece]?.le })
                : t('Aucun médicament trouvé')}
            </div>
          ) : (
            medsFiltres.map(m => (
              <div
                key={m.id}
                className="drogue-item"
                onClick={() => navigate(`/drogues/fiche/${m.id}`)}
              >
                <button
                  className={`favori-btn ${favorisIds.has(m.id) ? 'actif' : ''}`}
                  onClick={e => { e.stopPropagation(); estPro ? toggleFavori(m.id, m.estCustom) : setShowProMsg(true) }}
                >
                  {favorisIds.has(m.id) ? '★' : '☆'}
                </button>

                <div className="drogue-info">
                  <span className="drogue-nom">{m.nom}</span>
                  {espece && !categorie && m.categorie ? (
                    <span className="drogue-sous-cat">{t(m.categorie)}</span>
                  ) : m.sous_categories?.length > 0 && (
                    <span className="drogue-sous-cat">{m.sous_categories.map(s => t(s)).join(', ')}</span>
                  )}
                  {m.badge === 'equipe' && (
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--primary)', background: 'rgba(37,77,86,0.1)', padding: '2px 8px', borderRadius: 999, display: 'inline-block', marginTop: 2 }}>{t('Équipe')}</span>
                  )}
                  {m.badge === 'personnel' && (
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-hint)', background: 'var(--bg-secondary)', padding: '2px 8px', borderRadius: 999, display: 'inline-block', marginTop: 2 }}>{enAnglais ? 'Personal' : 'Personnel'}</span>
                  )}
                </div>

                <IconesEspeces especes={m.especes} taille={36} />
              </div>
            ))
          )}
        </div>
      )}
      {/* Un membre de la clinique consulte les médicaments sans en ajouter. */}
      {!lectureSeule && (() => {
        const peutAjouter = estEquipe
          ? (roleEquipe === 'admin' || roleEquipe === 'proprietaire')
          : estPro
        return (
          <button
            className="btn-fab"
            aria-label={peutAjouter ? t('Ajouter un médicament') : t('Ajouter un médicament (fonctionnalité Pro)')}
            onClick={() => peutAjouter
              ? navigate(`/drogues/ajouter?${[espece && `espece=${espece}`, categorie && `categorie=${encodeURIComponent(categorie)}`].filter(Boolean).join('&')}`)
              : setShowProMsg(true)}
          >
            +
            {!peutAjouter && !estEquipe && <BadgePro surBouton toujours />}
          </button>
        )
      })()}

      {showProMsg && <PopupPro onClose={() => setShowProMsg(false)} />}

    </div>
  )
}
