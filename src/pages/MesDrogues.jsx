import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useProfil } from '../context/ProfilContext'
import BadgePro from '../components/BadgePro'
import IconeElement from '../components/IconeElement'
import { t } from '../lib/i18n'
import { ESPECES_CONFIG, libelleEspeces } from '../data/especes'
import { invaliderFavoris } from '../lib/favoris'

/* Mes médicaments favoris (raccourci de Pharmacologie et de Calcul rapide).
   Même présentation que l'onglet Favoris : sections par catégorie avec
   leur nombre, une ligne par médicament avec ses espèces, étoile pour
   retirer. Les espèces se filtrent avec des puces sur place.
   La version personnalisée d'un médicament d'Adjuvet remplace l'originale. */

function Etoile() {
  // Même étoile pleine que EtoileFavori (la police d'icônes n'en a pas).
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <path
        d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function MesDrogues() {
  const navigate = useNavigate()
  const { estEquipe, teamId, estPro } = useProfil()
  const [favoris, setFavoris] = useState([])
  const [loading, setLoading] = useState(true)
  const [especeFiltree, setEspeceFiltree] = useState('tous')
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    async function chargerFavoris() {
      try {
        const { data: { user } } = await supabase.auth.getUser()

        const { data: favs } = await supabase
          .from('favoris')
          .select('medicament_id, custom_medicament_id')
          .eq('user_id', user.id)

        if (!favs || favs.length === 0) {
          setFavoris([])
          setLoading(false)
          return
        }

        const idsBase = favs.map(f => f.medicament_id).filter(Boolean)
        const idsCustom = favs.map(f => f.custom_medicament_id).filter(Boolean)

        const [{ data: meds }, { data: medsCustom }, { data: medsCustomBase }] = await Promise.all([
          idsBase.length > 0
            ? supabase.from('medicaments').select('*').in('id', idsBase).order('nom', { ascending: true })
            : { data: [] },
          idsCustom.length > 0
            ? supabase.from('medicaments_custom').select('*').in('id', idsCustom).order('nom', { ascending: true })
            : { data: [] },
          idsBase.length > 0
            ? estEquipe && teamId
              ? supabase.from('medicaments_custom').select('*').eq('equipe_id', teamId).in('medicament_id', idsBase).order('nom', { ascending: true })
              : supabase.from('medicaments_custom').select('*').eq('user_id', user.id).in('medicament_id', idsBase).order('nom', { ascending: true })
            : { data: [] },
        ])

        // _favori : la ligne de la table favoris à retirer (l'original, même remplacé).
        const medsBaseAvecCustom = (meds || []).map(m => {
          const custom = (medsCustomBase || []).find(c => c.medicament_id === m.id)
          const favori = { medicament_id: m.id }
          return custom ? { ...custom, estCustom: true, _favori: favori } : { ...m, _favori: favori }
        })

        setFavoris([
          ...medsBaseAvecCustom,
          ...(medsCustom || []).map(m => ({ ...m, estCustom: true, _favori: { custom_medicament_id: m.id } })),
        ].sort((a, b) => a.nom.localeCompare(b.nom)))
      } catch (err) {
        console.error('Erreur chargement favoris:', err)
      } finally {
        setLoading(false)
      }
    }
    chargerFavoris()
  }, [estEquipe, teamId])

  async function retirerFavori(m) {
    setErreur('')
    const { data: { user } } = await supabase.auth.getUser()
    const [colonne, id] = Object.entries(m._favori)[0]
    const { error } = await supabase.from('favoris').delete().eq('user_id', user.id).eq(colonne, id)
    if (error) { setErreur(t('Le favori n\'a pas pu être retiré.')); return }
    setFavoris(prev => prev.filter(f => f !== m))
    invaliderFavoris()
  }

  // Puces d'espèces : seulement celles présentes, avec leur nombre.
  const ordreEspeces = Object.keys(ESPECES_CONFIG)
  const especes = [...new Set(favoris.flatMap(m => m.especes || []))]
    .filter(e => ESPECES_CONFIG[e])
    .sort((a, b) => ordreEspeces.indexOf(a) - ordreEspeces.indexOf(b))
  const puces = [
    { id: 'tous', label: t('Toutes'), n: favoris.length },
    ...especes.map(e => ({ id: e, label: ESPECES_CONFIG[e].label, n: favoris.filter(m => m.especes?.includes(e)).length })),
  ]
  const filtre = puces.some(p => p.id === especeFiltree) ? especeFiltree : 'tous'

  const favorisFiltres = filtre === 'tous'
    ? favoris
    : favoris.filter(m => m.especes?.includes(filtre))

  // Grouper par catégorie
  const parCategorie = favorisFiltres.reduce((acc, m) => {
    const cat = m.categorie || 'Autre'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(m)
    return acc
  }, {})

  if (loading) return <div className="admin-loading">{t('Chargement...')}</div>

  return (
    <div className="fav-page">

      {!estPro && (
        <div className="fav-pro">
          <BadgePro enLigne toujours />
          <p>{t('Le forfait Pro est requis pour mettre des médicaments en favoris.')}</p>
          <button type="button" className="fav-pro-bouton" onClick={() => navigate('/abonnement')}>
            {t('S\'abonner')}
          </button>
        </div>
      )}

      {favoris.length === 0 ? (
        <div className="fav-vide">
          <i className="ti ti-star" aria-hidden="true"></i>
          <p className="fav-vide-titre">{t('Aucun médicament en favori')}</p>
          <p>{t('Touche l\'étoile d\'une fiche de médicament pour l\'épingler ici.')}</p>
          <button type="button" className="fav-bouton" onClick={() => navigate('/recherche')}>
            <i className="ti ti-search" aria-hidden="true"></i>
            {t('Rechercher')}
          </button>
        </div>
      ) : (
        <>
          {puces.length > 2 && (
            <div className="nt-filtres" role="radiogroup" aria-label={t('Filtrer par espèce')}>
              {puces.map(p => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={filtre === p.id}
                  className={`nt-filtre${filtre === p.id ? ' actif' : ''}`}
                  onClick={() => setEspeceFiltree(p.id)}
                >
                  <span>{p.label}</span>
                  <span className="nt-filtre-compte">{p.n}</span>
                </button>
              ))}
            </div>
          )}
          {erreur && <p className="form-erreur" role="alert">{erreur}</p>}

          {Object.entries(parCategorie).map(([categorie, meds]) => (
            <section key={categorie} className="rech-groupe fav-groupe">
              <div className="rech-groupe-entete">
                <h2>{t(categorie)}</h2>
                <span className="rech-type">{meds.length}</span>
              </div>
              <ul className="rech-liste">
                {meds.map(m => (
                  <li key={m.id} className="rech-ligne">
                    <button type="button" className="rech-ligne-bouton" onClick={() => navigate(`/drogues/fiche/${m.id}`)}>
                      <IconeElement element={{ type: 'medicament' }} />
                      <span className="rech-ligne-texte">
                        <span className="rech-ligne-texte fav-ligne-texte">
                          <span className="rech-ligne-titre">{m.nom}</span>
                          {m.especes?.length > 0 && (
                            <span className="fav-espece" title={m.especes.map(x => ESPECES_CONFIG[x]?.label || x).join(', ')}>
                              {libelleEspeces(m.especes)}
                            </span>
                          )}
                        </span>
                        {m.sous_categories?.length > 0 && (
                          <span className="rech-ligne-detail">{m.sous_categories.map(s => t(s)).join(', ')}</span>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="etoile-favori actif"
                      onClick={() => retirerFavori(m)}
                      aria-label={`${t('Retirer des favoris')} : ${m.nom}`}
                      title={t('Retirer des favoris')}
                    >
                      <Etoile />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

    </div>
  )
}
