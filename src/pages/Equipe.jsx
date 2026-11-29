import { useState, useEffect, useContext } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useProfil } from '../context/ProfilContext'
import { NavGuardContext } from '../context/NavigationContext'
import Babillard from '../components/Babillard'
import PastilleMembre from '../components/PastilleMembre'
import Tiroir from '../components/Tiroir'
import { texteNotification } from '../lib/activiteEquipe'
import { chargerResumeEquipe, joursAvantEcheance, cetteSemaine } from '../lib/equipe'
import { t, tn, locale } from '../lib/i18n'

// ─── TÂCHES ───────────────────────────────────────────────
const STATUTS = [
  { id: 'todo', label: t('À faire'), couleur: '#666', bg: 'var(--bg-secondary)', icone: 'ti-circle' },
  { id: 'en_cours', label: t('En cours'), couleur: '#1976D2', bg: '#E3F2FD', icone: 'ti-clock' },
  { id: 'termine', label: t('Terminé'), couleur: '#388E3C', bg: '#E8F5E9', icone: 'ti-circle-check' },
]

/* Échéance d'une tâche à faire : texte et ton de la pastille. */
function echeance(dateEcheance) {
  const j = joursAvantEcheance(dateEcheance)
  if (j === null) return null
  if (j < 0) return { texte: t('En retard'), ton: 'retard' }
  if (j === 0) return { texte: t('Aujourd\'hui'), ton: 'bientot' }
  if (j === 1) return { texte: t('Demain'), ton: 'bientot' }
  const d = new Date(dateEcheance.slice(0, 10) + 'T12:00:00')
  if (j < 7) {
    const jour = d.toLocaleDateString(locale, { weekday: 'long' })
    return { texte: jour.charAt(0).toUpperCase() + jour.slice(1), ton: 'plus' }
  }
  return { texte: d.toLocaleDateString(locale, { day: 'numeric', month: 'short' }), ton: 'plus' }
}

function Taches({ onCompte }) {
  const { teamId } = useProfil()
  const [voirFaites, setVoirFaites] = useState(false)
  const [taches, setTaches] = useState([])
  const [membres, setMembres] = useState([])
  const [chargementEnCours, setLoading] = useState(true)
  // Sans clinique, rien à charger.
  const loading = Boolean(teamId) && chargementEnCours
  const [userId, setUserId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [tacheActive, setTacheActive] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [confirmSupprimer, setConfirmSupprimer] = useState(null)
  const [form, setForm] = useState({ titre: '', description: '', assignee_id: '', date_echeance: '' })
  const [saving, setSaving] = useState(false)
  const [filtreMes, setFiltreMes] = useState(false)

  // Incrémenté pour relire les tâches (temps réel ou après une action).
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!teamId) return
    let actif = true
    async function charger() {
      const { data: { user } } = await supabase.auth.getUser()

      const { data: t } = await supabase
        .from('taches')
        .select('*')
        .eq('team_id', teamId)
        .order('date_echeance', { ascending: true, nullsFirst: false })

      const { data: mems } = await supabase
        .from('membres_equipe')
        .select('user_id, profiles(nom, avatar_url)')
        .eq('equipe_id', teamId)

      if (!actif) return
      setUserId(user.id)
      setTaches(t || [])
      setMembres(mems || [])
      setLoading(false)
    }
    charger()
    return () => { actif = false }
  }, [teamId, version])

  // Temps réel : une modification par un collègue relit les tâches.
  useEffect(() => {
    if (!teamId) return
    const channel = supabase
      .channel('taches-' + teamId + '-' + Date.now())
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'taches',
        filter: `team_id=eq.${teamId}`
      }, () => setVersion(v => v + 1))
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [teamId])

  async function toggleTermine(tache) {
    const { data: { user } } = await supabase.auth.getUser()
    const nouveauStatut = tache.statut === 'termine' ? 'todo' : 'termine'
    const maintenant = new Date().toISOString()
    await supabase.from('taches').update({
      statut: nouveauStatut,
      modifie_par: user.id,
      modifie_le: maintenant,
    }).eq('id', tache.id)
    setTaches(prev => prev.map(t => t.id === tache.id ? { ...t, statut: nouveauStatut, modifie_par: user.id, modifie_le: maintenant } : t))
  }

  async function creerTache() {
    if (!form.titre.trim()) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    const { data: newTache } = await supabase.from('taches').insert({
      team_id: teamId,
      titre: form.titre.trim(),
      description: form.description.trim() || null,
      assignee_id: form.assignee_id || null,
      date_echeance: form.date_echeance || null,
      statut: 'todo',
      created_by: user.id,
      modifie_par: user.id,
      modifie_le: new Date().toISOString(),
    }).select('id').single()
    if (form.assignee_id && form.assignee_id !== user.id) {
      await supabase.functions.invoke('send-notification', {
        body: {
          recipients: [form.assignee_id],
          type: 'tache_assignee',
          reference_type: 'tache',
          reference_id: newTache?.id || null,
        },
      })
    }
    setForm({ titre: '', description: '', assignee_id: '', date_echeance: '' })
    setShowForm(false)
    setSaving(false)
    setVersion(v => v + 1)
  }

  async function sauvegarderEdit() {
    if (!editForm?.titre?.trim()) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('taches').update({
      titre: editForm.titre.trim(),
      description: editForm.description?.trim() || null,
      assignee_id: editForm.assignee_id || null,
      date_echeance: editForm.date_echeance || null,
      statut: editForm.statut,
      modifie_par: user.id,
      modifie_le: new Date().toISOString(),
    }).eq('id', tacheActive.id)
    if (editForm.assignee_id && editForm.assignee_id !== tacheActive.assignee_id && editForm.assignee_id !== user.id) {
      await supabase.functions.invoke('send-notification', {
        body: {
          recipients: [editForm.assignee_id],
          type: 'tache_assignee',
          reference_type: 'tache',
          reference_id: tacheActive.id,
        },
      })
    }
    setTaches(prev => prev.map(t => t.id === tacheActive.id ? { ...t, ...editForm } : t))
    setTacheActive(null)
    setEditForm(null)
    setSaving(false)
  }

  function ouvrirEdit(tache) {
    setTacheActive(tache)
    setEditForm({
      titre: tache.titre || '',
      description: tache.description || '',
      assignee_id: tache.assignee_id || '',
      date_echeance: tache.date_echeance ? tache.date_echeance.slice(0, 10) : '',
      statut: tache.statut || 'todo',
    })
  }

  async function supprimerTache(id) {
    await supabase.from('taches').delete().eq('id', id)
    setTaches(prev => prev.filter(t => t.id !== id))
    setConfirmSupprimer(null)
    setTacheActive(null)
    setEditForm(null)
  }

  const nomDe = id => membres.find(m => m.user_id === id)?.profiles?.nom || t('un membre')
  const enCours = taches.filter(x => x.statut !== 'termine')
  const visibles = filtreMes ? enCours.filter(x => x.assignee_id === userId) : enCours
  // En retard d'abord, puis par échéance ; sans échéance à la fin.
  const aFaire = [...visibles].sort((a, b) =>
    (joursAvantEcheance(a.date_echeance) ?? Infinity) - (joursAvantEcheance(b.date_echeance) ?? Infinity))
  const faites = taches
    .filter(x => x.statut === 'termine' && (!filtreMes || x.assignee_id === userId))
    .sort((a, b) => String(b.modifie_le || '').localeCompare(String(a.modifie_le || '')))
  const faitesSemaine = faites.filter(x => cetteSemaine(x.modifie_le))
  const faitesAvant = faites.filter(x => !faitesSemaine.includes(x))

  // Le compteur « à faire » de la carte Tâches suit les changements.
  useEffect(() => {
    if (!loading) onCompte?.(enCours.length)
  }, [enCours.length, loading]) // eslint-disable-line react-hooks/exhaustive-deps

  function sousTitre(tache) {
    if (tache.statut === 'termine') return t('Faite par {nom}', { nom: tache.modifie_par === userId ? t('toi') : nomDe(tache.modifie_par) })
    const qui = !tache.assignee_id ? t('Non assignée')
      : tache.assignee_id === userId ? t('Assignée à toi')
        : t('Assignée à {nom}', { nom: nomDe(tache.assignee_id) })
    return tache.statut === 'en_cours' ? `${qui} · ${t('En cours')}` : qui
  }

  const ligne = tache => {
    const faite = tache.statut === 'termine'
    const ech = faite ? null : echeance(tache.date_echeance)
    return (
      <li key={tache.id} className={`tq-ligne${faite ? ' faite' : ''}`}>
        <button
          type="button"
          className={`tq-case${faite ? ' cochee' : ''}`}
          onClick={() => toggleTermine(tache)}
          aria-pressed={faite}
          aria-label={faite ? t('Marquer « {titre} » comme à faire', { titre: tache.titre }) : t('Marquer « {titre} » comme faite', { titre: tache.titre })}
        >
          {faite && <i className="ti ti-check" aria-hidden="true"></i>}
        </button>
        <button type="button" className="tq-contenu" onClick={() => ouvrirEdit(tache)}>
          <span className="tq-titre">{tache.titre}</span>
          <span className="tq-sous">{sousTitre(tache)}</span>
        </button>
        {ech && <span className={`tq-echeance tq-echeance--${ech.ton}`}>{ech.texte}</span>}
      </li>
    )
  }

  const inputStyle = {
    border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px',
    fontSize: 14, background: 'var(--bg-secondary)', color: 'var(--text-primary)',
    outline: 'none', width: '100%', boxSizing: 'border-box',
  }

  return (
    <div className="tq-page">
      {loading && <p className="nt-aucune">{t('Chargement...')}</p>}

      {!loading && taches.length === 0 && (
        <div className="nt-vide">
          <i className="ti ti-checklist" aria-hidden="true"></i>
          <p className="nt-vide-titre">{t('Aucune tâche pour l\'instant')}</p>
          <p>{t('Touche « Nouvelle tâche » pour en créer une et l\'assigner à un collègue.')}</p>
        </div>
      )}

      {!loading && taches.length > 0 && (
        <>
          <div className="nt-entete-liste">
            <h2 className="nt-section-titre">{t('À faire · {n}', { n: aFaire.length })}</h2>
            <button type="button" className="nt-lien" aria-pressed={filtreMes} onClick={() => setFiltreMes(v => !v)}>
              <i className={`ti ${filtreMes ? 'ti-users' : 'ti-user'}`} aria-hidden="true"></i>
              {filtreMes ? t('Toutes les tâches') : t('Mes tâches')}
            </button>
          </div>
          {aFaire.length > 0
            ? <ul className="tq-liste">{aFaire.map(ligne)}</ul>
            : <p className="nt-aucune">{filtreMes ? t('Rien à faire pour toi.') : t('Rien à faire. Bravo !')}</p>}

          {faitesSemaine.length > 0 && (
            <>
              <h2 className="nt-section-titre tq-section">{t('Faites cette semaine · {n}', { n: faitesSemaine.length })}</h2>
              <ul className="tq-liste">{faitesSemaine.map(ligne)}</ul>
            </>
          )}

          {faitesAvant.length > 0 && (
            <>
              <div className="nt-archives">
                <button type="button" className="nt-archives-bouton" aria-expanded={voirFaites} onClick={() => setVoirFaites(v => !v)}>
                  <i className={`ti ${voirFaites ? 'ti-chevron-up' : 'ti-history'}`} aria-hidden="true"></i>
                  {voirFaites ? t('Masquer les tâches faites') : t('Voir les tâches faites ({n})', { n: faitesAvant.length })}
                </button>
              </div>
              {voirFaites && <ul className="tq-liste">{faitesAvant.map(ligne)}</ul>}
            </>
          )}
        </>
      )}

      <button type="button" className="nt-nouvelle" onClick={() => setShowForm(true)}>
        <i className="ti ti-plus" aria-hidden="true"></i>
        {t('Nouvelle tâche')}
      </button>

      {/* Popup: nouvelle tâche */}
      {showForm && (
        <div className="popup-overlay" onClick={() => setShowForm(false)}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>{t('Nouvelle tâche')}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                placeholder={t('Titre de la tâche *')}
                value={form.titre}
                onChange={e => setForm(f => ({ ...f, titre: e.target.value }))}
                style={inputStyle}
              />
              <textarea
                placeholder={t('Description (optionnel)')}
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={2}
                style={{ ...inputStyle, resize: 'none', fontFamily: 'inherit' }}
              />
              <select value={form.assignee_id} onChange={e => setForm(f => ({ ...f, assignee_id: e.target.value }))} style={inputStyle}>
                <option value="">{t('Assigner à… (optionnel)')}</option>
                {membres.map(m => <option key={m.user_id} value={m.user_id}>{m.profiles?.nom}</option>)}
              </select>
              <div style={{ position: 'relative' }}>
                <input
                  type="date"
                  value={form.date_echeance}
                  onChange={e => setForm(f => ({ ...f, date_echeance: e.target.value }))}
                  style={{ ...inputStyle, color: form.date_echeance ? 'var(--text-primary)' : 'transparent' }}
                />
                {!form.date_echeance && (
                  <span style={{
                    position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                    fontSize: 14, color: 'var(--text-hint)', pointerEvents: 'none',
                  }}>{t('Date d\'échéance (optionnel)')}</span>
                )}
              </div>
            </div>
            <div className="popup-actions-centrees" style={{ marginTop: 20 }}>
              <button className="labo-btn-secondary" style={{ flex: 1 }} onClick={() => setShowForm(false)}>{t('Annuler')}</button>
              <button
                style={{
                  flex: 1, background: 'var(--primary)', color: '#fff', border: 'none',
                  borderRadius: 10, padding: '12px 0', fontSize: 14, fontWeight: 700,
                  cursor: form.titre.trim() ? 'pointer' : 'not-allowed', opacity: form.titre.trim() ? 1 : 0.5,
                }}
                onClick={creerTache}
                disabled={!form.titre.trim() || saving}
              >
                {saving ? t('Création...') : t('Créer')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup: modifier une tâche */}
      {tacheActive && editForm && (
        <div className="popup-overlay" onClick={() => { setTacheActive(null); setEditForm(null) }}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{t('Modifier la tâche')}</p>
              <button onClick={() => setConfirmSupprimer(tacheActive.id)} aria-label={t('Supprimer la tâche')} style={{
                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-red)', fontSize: 18,
              }}>
                <i className="ti ti-trash"></i>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                placeholder={t('Titre *')}
                value={editForm.titre}
                onChange={e => setEditForm(f => ({ ...f, titre: e.target.value }))}
                style={inputStyle}
              />
              <textarea
                placeholder={t('Description (optionnel)')}
                value={editForm.description}
                onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                rows={2}
                style={{ ...inputStyle, resize: 'none', fontFamily: 'inherit' }}
              />
              <select value={editForm.assignee_id} onChange={e => setEditForm(f => ({ ...f, assignee_id: e.target.value }))} style={inputStyle}>
                <option value="">{t('Assigner à… (optionnel)')}</option>
                {membres.map(m => <option key={m.user_id} value={m.user_id}>{m.profiles?.nom}</option>)}
              </select>
              <div style={{ position: 'relative' }}>
                <input
                  type="date"
                  value={editForm.date_echeance}
                  onChange={e => setEditForm(f => ({ ...f, date_echeance: e.target.value }))}
                  style={{ ...inputStyle, color: editForm.date_echeance ? 'var(--text-primary)' : 'transparent' }}
                />
                {!editForm.date_echeance && (
                  <span style={{
                    position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                    fontSize: 14, color: 'var(--text-hint)', pointerEvents: 'none',
                  }}>{t('Date d\'échéance (optionnel)')}</span>
                )}
              </div>

              <div>
                <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-hint)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>{t('Statut')}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {STATUTS.map(s => (
                    <button
                      key={s.id}
                      onClick={() => setEditForm(f => ({ ...f, statut: s.id }))}
                      style={{
                        fontSize: 12, fontWeight: 700, padding: '6px 14px', borderRadius: 999,
                        border: editForm.statut === s.id ? `2px solid ${s.couleur}` : '2px solid transparent',
                        cursor: 'pointer',
                        background: editForm.statut === s.id ? s.bg : 'var(--bg-secondary)',
                        color: editForm.statut === s.id ? s.couleur : 'var(--text-hint)',
                        display: 'flex', alignItems: 'center', gap: 5,
                      }}
                    >
                      <i className={`ti ${s.icone}`} style={{ fontSize: 12 }}></i>
                      {s.label}
                    </button>
                  ))}
                </div>
                {editForm.statut === 'termine' && tacheActive.modifie_par && (
                  <p style={{ fontSize: 12, color: 'var(--text-hint)', marginTop: 10 }}>
                    {t('Terminé par') + ' '}
                    {membres.find(m => m.user_id === tacheActive.modifie_par)?.profiles?.nom || t('un membre')}
                    {tacheActive.modifie_le && (' · ' + new Date(tacheActive.modifie_le).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }))}
                  </p>
                )}
              </div>
            </div>

            <div className="popup-actions-centrees" style={{ marginTop: 20 }}>
              <button className="labo-btn-secondary" style={{ flex: 1 }} onClick={() => { setTacheActive(null); setEditForm(null) }}>{t('Annuler')}</button>
              <button
                style={{
                  flex: 1, background: 'var(--primary)', color: '#fff', border: 'none',
                  borderRadius: 10, padding: '12px 0', fontSize: 14, fontWeight: 700,
                  cursor: editForm.titre.trim() ? 'pointer' : 'not-allowed', opacity: editForm.titre.trim() ? 1 : 0.5,
                }}
                onClick={sauvegarderEdit}
                disabled={!editForm.titre.trim() || saving}
              >
                {saving ? t('Sauvegarde...') : t('Sauvegarder')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup: confirmer suppression */}
      {confirmSupprimer && (
        <div className="popup-overlay" onClick={() => setConfirmSupprimer(null)}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', padding: '8px 0 16px' }}>
              <i className="ti ti-trash" style={{ fontSize: 36, color: 'var(--accent-red)', marginBottom: 10, display: 'block' }}></i>
              <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{t('Supprimer cette tâche ?')}</p>
            </div>
            <div className="popup-actions-centrees">
              <button className="labo-btn-secondary" style={{ flex: 1 }} onClick={() => setConfirmSupprimer(null)}>{t('Annuler')}</button>
              <button className="btn-supprimer-medicament" style={{ flex: 1 }} onClick={() => supprimerTache(confirmSupprimer)}>{t('Supprimer')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── CLOCHE NOTIFICATIONS (mini, blanche) ─────────────────
function ClocheMini() {
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [notifs, setNotifs] = useState([])
  const { estEquipe } = useProfil()
  const navigate = useNavigate()

  function naviguerNotif(notif) {
    setOpen(false)
    if (notif.reference_type === 'babillard') navigate('/equipe?tab=babillard')
    else if (notif.reference_type === 'tache') navigate('/equipe?tab=taches')
    else if (notif.reference_type === 'transfert') navigate('/equipe/transfert')
  }

  useEffect(() => {
    if (!estEquipe) return
    async function charger() {
      const { data: { user } } = await supabase.auth.getUser()
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20)
      setNotifs(data || [])
      setCount((data || []).filter(n => !n.lu).length)
    }
    charger()
    let active = true
    let channel = null
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!active || !user) return
      const name = 'notifs-eq-' + user.id + '-' + Date.now()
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

  async function marquerLues() {
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('notifications').update({ lu: true }).eq('user_id', user.id).eq('lu', false)
    setCount(0)
    setNotifs(prev => prev.map(n => ({ ...n, lu: true })))
  }

  if (!estEquipe) return null

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        className="eq-rond"
        onClick={() => { setOpen(o => !o); if (!open && count > 0) marquerLues() }}
        aria-label={count > 0 ? tn(count, 'Notifications, {n} non lue', 'Notifications, {n} non lues') : t('Notifications')}
        aria-expanded={open}
      >
        <i className="ti ti-bell" aria-hidden="true"></i>
        {count > 0 && <span className="eq-rond-compte" aria-hidden="true">{count > 9 ? '9+' : count}</span>}
      </button>

      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setOpen(false)} />
          <div style={{
            position: 'absolute', top: 44, right: 0, zIndex: 100, width: 280,
            background: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 14, boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
            overflow: 'hidden',
          }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{t('Notifications')}</p>
            </div>
            {notifs.length === 0 ? (
              <div style={{ padding: '24px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: 13, color: 'var(--text-hint)' }}>{t('Aucune notification')}</p>
              </div>
            ) : (
              <div style={{ maxHeight: 320, overflow: 'auto' }}>
                {notifs.map(n => (
                  <div key={n.id}
                    onClick={() => naviguerNotif(n)}
                    style={{
                      padding: '12px 16px', borderBottom: '1px solid var(--border)',
                      background: n.lu ? 'transparent' : 'var(--bg-secondary)',
                      cursor: n.reference_type ? 'pointer' : 'default',
                    }}
                  >
                    <p style={{ fontSize: 13, color: 'var(--text-primary)', margin: 0, lineHeight: 1.4 }}>{texteNotification(n)}</p>
                    <p style={{ fontSize: 12, color: 'var(--text-hint)', margin: '4px 0 0' }}>
                      {new Date(n.created_at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ─── PAGE ÉQUIPE ──────────────────────────────────────────
function libelleRole(role) {
  if (role === 'proprietaire') return t('Propriétaire')
  if (role === 'admin') return t('Admin')
  return t('Membre')
}

/* Page de la clinique : bandeau violet (nom, membres, cloche, réglages),
   deux cartes pour passer du babillard aux tâches, puis leur contenu. */
export default function Equipe() {
  const [searchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  // Un ancien lien vers ?tab=notes retombe sur le babillard.
  const [sousOnglet, setSousOnglet] = useState(tabParam === 'taches' ? 'taches' : 'babillard')
  const { estEquipe, chargement, roleEquipe, teamId } = useProfil()
  const { demanderConfirmation } = useContext(NavGuardContext)
  const navigate = useNavigate()
  const [clinique, setClinique] = useState('')
  const [membres, setMembres] = useState([])
  const [resume, setResume] = useState(null)
  const [aFaire, setAFaire] = useState(null)
  const [tiroirMembres, setTiroirMembres] = useState(false)
  const estGestion = roleEquipe === 'proprietaire' || roleEquipe === 'admin'

  /* Un lien vers un onglet (notification) l'ouvre aussi quand la page
     est déjà affichée : on suit chaque nouvelle navigation. */
  const { key: cleNavigation } = useLocation()
  const [navigationVue, setNavigationVue] = useState(cleNavigation)
  if (cleNavigation !== navigationVue) {
    setNavigationVue(cleNavigation)
    if (tabParam === 'babillard' || tabParam === 'taches') setSousOnglet(tabParam)
  }

  useEffect(() => {
    if (!teamId) return
    let actif = true
    Promise.all([
      supabase.from('equipes').select('nom').eq('id', teamId).single(),
      supabase.from('membres_equipe').select('user_id, role, profiles(nom, avatar_url)').eq('equipe_id', teamId),
      // Lu avant que le babillard note la visite : garde le compte des nouveaux.
      chargerResumeEquipe(teamId),
    ]).then(([{ data: eq }, { data: mems }, res]) => {
      if (!actif) return
      setClinique(eq?.nom || '')
      const ordre = { proprietaire: 0, admin: 1 }
      setMembres((mems || []).sort((a, b) => (ordre[a.role] ?? 2) - (ordre[b.role] ?? 2) || String(a.profiles?.nom).localeCompare(String(b.profiles?.nom))))
      setResume(res)
    })
    return () => { actif = false }
  }, [teamId])

  if (chargement) return null

  if (!estEquipe) {
    return (
      <div className="page-calculateurs">
        <div className="calc-form" style={{ textAlign: 'center', padding: '48px 0' }}>
          <i className="ti ti-lock" style={{ fontSize: 48, color: 'var(--accent-gold)', display: 'block', marginBottom: 14 }}></i>
          <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{t('Forfait Équipe requis')}</p>
          <p style={{ fontSize: 14, color: 'var(--text-hint)' }}>{t('Cette section est réservée au forfait Équipe.')}</p>
        </div>
      </div>
    )
  }

  const nbAFaire = aFaire ?? resume?.aFaire ?? 0
  const nouveaux = resume?.nouveaux ?? 0
  const visibles = membres.slice(0, 4)

  const cartes = [
    {
      id: 'babillard', titre: t('Babillard'), icone: 'ti-pin', ton: 'violet',
      badge: nouveaux > 0 ? { texte: tn(nouveaux, '{n} nouveau', '{n} nouveaux'), ton: 'peche' } : null,
    },
    {
      id: 'taches', titre: t('Tâches'), icone: 'ti-checklist', ton: 'vert',
      badge: nbAFaire > 0 ? { texte: t('{n} à faire', { n: nbAFaire }), ton: 'gris' } : null,
    },
  ]

  return (
    <div className="eq-page">
      <div className="eq-hero">
        <div className="eq-hero-barre">
          <button type="button" className="eq-rond" onClick={() => demanderConfirmation(() => navigate(-1))} aria-label={t('Retour')}>
            <i className="ti ti-arrow-left" aria-hidden="true"></i>
          </button>
          <div className="eq-hero-actions">
            <ClocheMini />
            {estGestion && (
              <button type="button" className="eq-rond" onClick={() => navigate('/equipe/gestion')} aria-label={t('Gestion de l\'équipe')}>
                <i className="ti ti-settings" aria-hidden="true"></i>
              </button>
            )}
          </div>
        </div>
        <div className="eq-hero-ligne">
          <h1 className="eq-nom">{clinique || t('Ma clinique')}</h1>
          {membres.length > 0 && (
            <button
              type="button"
              className="eq-membres"
              onClick={() => setTiroirMembres(true)}
              aria-label={tn(membres.length, 'Voir le {n} membre', 'Voir les {n} membres')}
            >
              <span className="eq-pile">
                {visibles.map(m => (
                  <PastilleMembre key={m.user_id} userId={m.user_id} nom={m.profiles?.nom} avatarUrl={m.profiles?.avatar_url} taille={28} />
                ))}
              </span>
              {membres.length > visibles.length && <span className="eq-plus">+{membres.length - visibles.length}</span>}
            </button>
          )}
        </div>
      </div>

      <div className="eq-cartes" role="tablist" aria-label={t('Sections de l\'équipe')}>
        {cartes.map(c => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={sousOnglet === c.id}
            className={`eq-carte${sousOnglet === c.id ? ' actif' : ''}`}
            onClick={() => setSousOnglet(c.id)}
          >
            <span className={`eq-carte-icone eq-carte-icone--${c.ton}`}><i className={`ti ${c.icone}`} aria-hidden="true"></i></span>
            <span className="eq-carte-titre">{c.titre}</span>
            {c.badge && <span className={`eq-badge eq-badge--${c.badge.ton}`}>{c.badge.texte}</span>}
          </button>
        ))}
      </div>

      <div className="eq-contenu">
        {sousOnglet === 'babillard' && <Babillard />}
        {sousOnglet === 'taches' && <Taches onCompte={setAFaire} />}
      </div>

      {tiroirMembres && (
        <Tiroir titre={tn(membres.length, '{n} membre', '{n} membres')} onFermer={() => setTiroirMembres(false)}>
          <ul className="eq-liste-membres">
            {membres.map(m => (
              <li key={m.user_id}>
                <PastilleMembre userId={m.user_id} nom={m.profiles?.nom} avatarUrl={m.profiles?.avatar_url} taille={36} />
                <span className="eq-liste-nom">{m.profiles?.nom || t('Membre')}</span>
                <span className={`eq-role${m.role === 'proprietaire' ? ' eq-role--proprio' : ''}`}>{libelleRole(m.role)}</span>
              </li>
            ))}
          </ul>
          {estGestion && (
            <button type="button" className="nt-lien eq-gerer" onClick={() => navigate('/equipe/gestion')}>
              <i className="ti ti-settings" aria-hidden="true"></i>
              {t('Gérer l\'équipe')}
            </button>
          )}
        </Tiroir>
      )}
    </div>
  )
}
