import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import IconesEspeces from '../components/IconesEspeces'
import MenuDeroulant from '../components/MenuDeroulant'
import { useProfil } from '../context/ProfilContext'
import BadgePro from '../components/BadgePro'
import { t } from '../lib/i18n'
import { ESPECES_CONFIG } from '../data/especes'
import { invaliderFavoris } from '../lib/favoris'

export default function MesDrogues() {
  const navigate = useNavigate()
  const { estEquipe, teamId, estPro } = useProfil()
  const [favoris, setFavoris] = useState([])
  const [loading, setLoading] = useState(true)
  const [especeFiltree, setEspeceFiltree] = useState('tous')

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

        const medsBaseAvecCustom = (meds || []).map(m => {
          const custom = (medsCustomBase || []).find(c => c.medicament_id === m.id)
          return custom ? { ...custom, estCustom: true } : m
        })

        setFavoris([
          ...medsBaseAvecCustom,
          ...(medsCustom || []).map(m => ({ ...m, estCustom: true })),
        ].sort((a, b) => a.nom.localeCompare(b.nom)))
      } catch (err) {
        console.error('Erreur chargement favoris:', err)
      } finally {
        setLoading(false)
      }
    }
    chargerFavoris()
  }, [estEquipe, teamId])

  async function retirerFavori(e, medicamentId) {
    e.stopPropagation()
    const { data: { user } } = await supabase.auth.getUser()
    const m = favoris.find(f => f.id === medicamentId)
    await supabase.from('favoris').delete()
      .eq('user_id', user.id)
      .eq(m?.estCustom ? 'custom_medicament_id' : 'medicament_id', medicamentId)
    setFavoris(prev => prev.filter(m => m.id !== medicamentId))
    invaliderFavoris()
  }

  // Espèces disponibles dans les favoris
  const especesDisponibles = ['tous', ...new Set(favoris.flatMap(m => m.especes || []))]

  // Filtrer par espèce
  const favorisFiltres = especeFiltree === 'tous'
    ? favoris
    : favoris.filter(m => m.especes?.includes(especeFiltree))

  // Grouper par catégorie
  const parCategorie = favorisFiltres.reduce((acc, m) => {
    const cat = m.categorie || 'Autre'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(m)
    return acc
  }, {})

  if (loading) return <div className="admin-loading">{t('Chargement...')}</div>

  return (
    <div className="drogues-page">

      {!estPro && (
        <div style={{
          background: 'rgba(var(--accent-gold-rgb, 180,140,40), 0.1)',
          border: '1px solid var(--accent-gold)',
          borderRadius: 12,
          padding: '14px 16px',
          marginBottom: 16,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}>
          <BadgePro enLigne toujours />
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 2px 0' }}>{t('Fonctionnalité Pro')}</p>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
              {t('Le forfait Pro est requis pour mettre des médicaments en favoris.')}
            </p>
          </div>
          <button
            onClick={() => navigate('/abonnement')}
            style={{
              background: 'var(--primary)', color: '#fff', border: 'none',
              borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700,
              cursor: 'pointer', flexShrink: 0,
            }}
          >
            {t('S\'abonner')}
          </button>
        </div>
      )}

      {favoris.length === 0 ? (
        <div className="mes-drogues-vide">
          <i className="ti ti-star" style={{ fontSize: 40, color: 'var(--text-hint)' }}></i>
          <p>{t('Aucun médicament en favori')}</p>
          <p className="mes-drogues-vide-hint">
            {t('Ajoutez des favoris en appuyant sur ★ dans les listes de médicaments.')}
          </p>
        </div>
      ) : (
        <>
          {/* ─── FILTRE ESPÈCE ─────────────────── */}
          <div className="champ">
            <MenuDeroulant
              etiquette={t('Filtrer par espèce')}
              valeur={especeFiltree}
              onChange={setEspeceFiltree}
              options={especesDisponibles.map(esp => ({
                valeur: esp,
                libelle: esp === 'tous' ? t('Toutes les espèces') : ESPECES_CONFIG[esp]?.label || esp,
              }))}
              icone={(
                <div className="champ-icone-wrapper">
                  <i className="ti ti-filter" style={{ fontSize: 18, color: 'var(--primary)' }}></i>
                </div>
              )}
            />
          </div>

          {/* ─── LISTE ─────────────────────────── */}
          {Object.entries(parCategorie).map(([categorie, meds]) => (
            <div key={categorie} className="drogues-groupe">
              <div className="drogues-sous-cat-titre">{t(categorie)}</div>
              <div className="drogues-liste">
                {meds.map(m => (
                  <div
                    key={m.id}
                    className="drogue-item"
                    onClick={() => navigate(`/drogues/fiche/${m.id}`)}
                  >
                    <button
                      className="favori-btn actif"
                      onClick={e => retirerFavori(e, m.id)}
                    >
                      ★
                    </button>
                    <div className="drogue-info">
                      <span className="drogue-nom">{m.nom}</span>
                      {m.sous_categories?.length > 0 && (
                        <span className="drogue-sous-cat">{m.sous_categories.map(s => t(s)).join(', ')}</span>
                      )}
                    </div>
                    <IconesEspeces especes={m.especes} taille={36} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

    </div>
  )
}
