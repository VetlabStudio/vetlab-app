import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import BadgePro from '../components/BadgePro'
import WidgetEquipe from '../components/WidgetEquipe'
import { OUTILS, SECTIONS } from '../data/registre'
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
      className="acc-cloche"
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


export default function Accueil() {
  const navigate = useNavigate()
  const [prenom, setPrenom] = useState('')
  const [avatarUrl, setAvatarUrl] = useState(null)
  const [nomClinique, setNomClinique] = useState('')
  const [showProMsg, setShowProMsg] = useState(false)
  const { teamId, estPro } = useProfil()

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

  /* Le haut de l'accueil est mauve foncé : la barre d'état du téléphone
     (Android, app installée) prend la même teinte, puis revient à la
     couleur de l'app en quittant la page. */
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) return
    const avant = meta.getAttribute('content')
    meta.setAttribute('content', '#2F1B5E')
    return () => meta.setAttribute('content', avant)
  }, [])

  useEffect(() => {
    if (!teamId) return
    supabase.from('equipes').select('nom').eq('id', teamId).single()
      .then(({ data }) => { if (data?.nom) setNomClinique(data.nom) })
  }, [teamId])

  return (
    <div className="accueil-v2">

      {/* HAUT EN DÉGRADÉ : salutation, recherche, clinique. Le dégradé suit la hauteur de ce bloc. */}
      <div className="acc-haut">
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
           
              <p className="acc-bonjour">{t('Bonjour')}</p>
              <h1 className="acc-nom">{prenom || t('Bienvenue')}</h1>
              {/* Le nom de la clinique est dans le widget Équipe, juste en dessous. */}
            </div>
          </div>
          <ClocheMiniAccueil />
        </div>

        {/* RECHERCHE */}
        <button type="button" className="acc-recherche" onClick={() => navigate('/recherche')}>
          <i className="ti ti-search" aria-hidden="true"></i>
          <span>{t('Rechercher un outil ou un médicament')}</span>
        </button>

        {/* CLINIQUE (forfait Équipe) */}
        <WidgetEquipe nomClinique={nomClinique} />
      </div>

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


