import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import BadgePro from '../components/BadgePro'
import IconeElement from '../components/IconeElement'
import { OUTILS, SECTIONS } from '../data/registre'
import { useFavoris } from '../lib/favoris'
import PopupPro from '../components/PopupPro'
import ModalInstallation from '../components/ModalInstallation'
import { useProfil } from '../context/ProfilContext'
import { t, tn } from '../lib/i18n'
import { compterSignalementsEnAttente } from '../lib/signalementsAttente'

/* Équipe : cloche toujours affichée, tenue à jour en direct. Autres
   forfaits : elle n'apparaît que s'il y a du non lu à l'ouverture de
   l'accueil (ex. un signalement d'erreur traité). Administration : elle
   apparaît aussi tant qu'au moins un signalement attend d'être traité
   (une seule pastille, peu importe le nombre de signalements). */
function ClocheMiniAccueil() {
  const [count, setCount] = useState(0)
  const [signalementsAttente, setSignalementsAttente] = useState(0)
  const { estEquipe } = useProfil()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    let channel = null
    async function charger() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase
        .from('notifications')
        .select('id, lu')
        .eq('user_id', user.id)
        .eq('lu', false)
      if (active) setCount((data || []).length)
      const attente = await compterSignalementsEnAttente(user)
      if (active) setSignalementsAttente(attente)
    }
    charger()
    if (!estEquipe) return () => { active = false }
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!active || !user) return
      const name = 'notifs-acc-' + user.id + '-' + Date.now()
      channel = supabase
        .channel(name)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        }, () => charger())
        .subscribe()
    })
    return () => { active = false; if (channel) supabase.removeChannel(channel) }
  }, [estEquipe])

  const total = count + (signalementsAttente > 0 ? 1 : 0)
  if (!estEquipe && total === 0) return null

  return (
    <button
      aria-label={total > 0 ? tn(total, 'Notifications, {n} non lue', 'Notifications, {n} non lues') : t('Notifications')}
      onClick={() => navigate('/notifications')}
      style={{
        background: 'var(--primary)', border: 'none', cursor: 'pointer',
        width: 40, height: 40, borderRadius: '50%',
        color: '#fff', fontSize: 20, position: 'relative',
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}
    >
      <i className="ti ti-bell" aria-hidden="true"></i>
      {total > 0 && (
        <span style={{
          position: 'absolute', top: -3, right: -3, background: 'var(--accent-red)',
          color: '#fff', borderRadius: '50%', width: 18, height: 18,
          fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {total > 9 ? '9+' : total}
        </span>
      )}
    </button>
  )
}

/* L'accueil montre les outils, protocoles et références épinglés (8 au
   plus) ; les médicaments épinglés sont seulement dans l'onglet Favoris. */
const MAX_FAVORIS_ACCUEIL = 8
const RANG_TYPES = { outil: 0, protocole: 1, reference: 2 }

export default function Accueil() {
  const navigate = useNavigate()
  const [prenom, setPrenom] = useState('')
  const [avatarUrl, setAvatarUrl] = useState(null)
  const [nomClinique, setNomClinique] = useState('')
  const [showProMsg, setShowProMsg] = useState(false)
  const { estEquipe, teamId, estPro } = useProfil()
  const { elements } = useFavoris()
  // Même ordre que les sections de l'onglet Favoris : outils, protocoles, références.
  const favoris = elements
    .filter(f => f.type !== 'medicament')
    .sort((a, b) => RANG_TYPES[a.type] - RANG_TYPES[b.type])

  function ouvrir(element) {
    if (element.pro && !estPro) setShowProMsg(true)
    else navigate(element.route)
  }

  useEffect(() => {
    async function chargerProfil() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase.from('profiles').select('nom, avatar_url').eq('id', user.id).single()
      if (data?.nom) setPrenom(data.nom)
      if (data?.avatar_url) setAvatarUrl(data.avatar_url)
    }
    chargerProfil()
  }, [])

  useEffect(() => {
    if (!teamId) return
    supabase.from('equipes').select('nom').eq('id', teamId).single()
      .then(({ data }) => { if (data?.nom) setNomClinique(data.nom) })
  }, [teamId])

  return (
    <div className="accueil-v2">

      {/* HEADER */}
      <div className="accueil-v2-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="accueil-v2-avatar">
            {avatarUrl
              ? <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <i className="ti ti-user" style={{ fontSize: 22, color: 'var(--text-hint)' }}></i>
            }
          </div>
          <div>
           
            <p style={{ fontSize: 14, color: 'var(--text-hint)', margin: 0 }}>{t('Bonjour')}</p>
            <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{prenom || t('Bienvenue')}</h1>
             {estEquipe && nomClinique && (
              <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 2px 0' }}>{nomClinique}</p>
            )}
          </div>
        </div>
        <ClocheMiniAccueil />
      </div>

      {/* RECHERCHE */}
      <button type="button" className="acc-recherche" onClick={() => navigate('/recherche')}>
        <i className="ti ti-search" aria-hidden="true"></i>
        <span>{t('Rechercher un outil ou un médicament')}</span>
      </button>

      {/* FAVORIS */}
      <section className="accueil-v2-section">
        <div className="acc-section-entete">
          <h2 className="accueil-v2-titre-section">{t('Outils et pages en favoris')}</h2>
          <div className="acc-liens">
            {favoris.length < MAX_FAVORIS_ACCUEIL && (
              <button type="button" className="acc-lien" onClick={() => navigate('/recherche')}>
                <i className="ti ti-plus" aria-hidden="true"></i>
                {t('Ajouter')}
              </button>
            )}
            {favoris.length > 0 && (
              <button type="button" className="acc-lien" onClick={() => navigate('/favoris')}>{t('Modifier')}</button>
            )}
          </div>
        </div>
        {favoris.length > 0 ? (
          <div className="acc-favoris">
            {favoris.slice(0, MAX_FAVORIS_ACCUEIL).map(f => (
              <button key={f.cle} type="button" className="acc-favori" onClick={() => ouvrir(f)}>
                <IconeElement element={f} taille="tuile" />
                <span className="acc-favori-label">{f.titre}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="acc-favoris-vide">{t('Touche l\'étoile en haut d\'un outil ou d\'une page pour l\'épingler ici.')}</p>
        )}
      </section>

      {/* BOÎTE À OUTILS */}
      <section className="accueil-v2-section">
        <div className="acc-section-entete">
          <h2 className="accueil-v2-titre-section">{t('Boîte à outils')}</h2>
          <span className="acc-compte">{tn(OUTILS.length, '{n} outil', '{n} outils')}</span>
        </div>
        <div className="accueil-v2-calc-grid">
          {OUTILS.map(c => (
            <button
              key={c.id}
              className="accueil-v2-calc-tuile"
              onClick={() => c.pro && !estPro ? setShowProMsg(true) : navigate(c.route)}
              style={{ position: 'relative' }}
            >
              <img src={c.icone} alt="" className="accueil-v2-calc-icone" />
              <span className="accueil-v2-calc-label">{c.label}</span>
              {c.pro && <BadgePro />}
            </button>
          ))}
        </div>
      </section>

      {/* RÉFÉRENCES */}
      <section className="accueil-v2-section">
        <h2 className="accueil-v2-titre-section">{t('Références')}</h2>
        <div className="acc-references">
          {SECTIONS.map(r => (
            <button
              key={r.id}
              type="button"
              className="acc-reference"
              onClick={() => r.pro && !estPro ? setShowProMsg(true) : navigate(r.route)}
            >
              <span className="acc-reference-icone"><img src={r.icone} alt="" /></span>
              <span className="acc-reference-label">{r.label}</span>
              {r.pro && <BadgePro />}
            </button>
          ))}
        </div>
      </section>

      <div style={{ height: 32 }} />
      {showProMsg && <PopupPro onClose={() => setShowProMsg(false)} />}
      <ModalInstallation />
    </div>
  )
}


