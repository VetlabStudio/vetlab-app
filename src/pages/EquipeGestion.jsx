import { useState, useEffect, useRef, useMemo } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { traduireErreur } from '../lib/messagesErreur'
import { useProfil } from '../context/ProfilContext'
import SuggestionCourriel from '../components/SuggestionCourriel'
import { suggererCourriel } from '../lib/suggestionCourriel'
import { useSuggestionCourriel } from '../hooks/useSuggestionCourriel'
import PastilleMembre from '../components/PastilleMembre'

const BUCKET_LOGOS = 'logos-cliniques'
const TAILLE_MAX_LOGO = 2 * 1024 * 1024 // 2 Mo
const LARGEUR_LOGO = 600 // px, après redimensionnement
const SEUIL_RECHERCHE = 8 // au-delà, la liste devient difficile à parcourir
const JOURS_VALIDITE = 7  // durée de vie d'une invitation

function invitationExpiree(creeLe) {
  if (!creeLe) return false
  return Date.now() - new Date(creeLe).getTime() > JOURS_VALIDITE * 86400000
}

const TYPES_LOGO = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']

const ORDRE_ROLE = { proprietaire: 0, admin: 1, membre: 2 }

function libelleRole(role) {
  if (role === 'proprietaire') return 'Propriétaire'
  if (role === 'admin') return 'Admin'
  return 'Membre'
}

function depuis(dateIso) {
  const jours = Math.floor((Date.now() - new Date(dateIso)) / 86400000)
  if (jours <= 0) return "aujourd'hui"
  if (jours === 1) return 'hier'
  if (jours < 7) return `il y a ${jours} jours`
  const semaines = Math.floor(jours / 7)
  if (semaines < 5) return `il y a ${semaines} semaine${semaines > 1 ? 's' : ''}`
  return `il y a ${Math.floor(jours / 30)} mois`
}

function sansAccent(texte) {
  return (texte || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/* Redimensionne et convertit en PNG avant l'envoi : le logo se
   retrouve embarqué dans chaque PDF, autant qu'il soit léger.
   Le SVG est envoyé tel quel, il est déjà minuscule. */
async function preparerLogo(fichier) {
  if (fichier.type === 'image/svg+xml') {
    return { blob: fichier, extension: 'svg', contentType: 'image/svg+xml' }
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(fichier)
  })
  const img = await new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = dataUrl
  })
  const echelle = Math.min(1, LARGEUR_LOGO / (img.width || LARGEUR_LOGO))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.width * echelle))
  canvas.height = Math.max(1, Math.round(img.height * echelle))
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  return { blob, extension: 'png', contentType: 'image/png' }
}

const JOURS_VALIDITE_TRANSFERT = 7

function finTransfert(transfert) {
  return new Date(new Date(transfert.cree_le).getTime() + JOURS_VALIDITE_TRANSFERT * 86400000)
}

function formaterDateLongue(date) {
  return date.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function EquipeGestion() {
  const { teamId, roleEquipe, chargement } = useProfil()
  const navigate = useNavigate()

  const [membres, setMembres] = useState([])
  const [invitations, setInvitations] = useState([])
  const [equipe, setEquipe] = useState(null)
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState(null)
  const [message, setMessage] = useState(null) // { type, texte }
  const [recherche, setRecherche] = useState('')

  const [emailsInput, setEmailsInput] = useState('')
  const [roleInvit, setRoleInvit] = useState('membre')
  const [envoi, setEnvoi] = useState(false)
  const [envoiProgress, setEnvoiProgress] = useState(null)
  const [erreurInvit, setErreurInvit] = useState('')
  const [msgSucces, setMsgSucces] = useState('')
  const [showInviteModal, setShowInviteModal] = useState(false)

  const [confirmRevoquer, setConfirmRevoquer] = useState(null)
  const [revocationEnCours, setRevocationEnCours] = useState(false)
  const [membreGere, setMembreGere] = useState(null)
  const [showTransfertModal, setShowTransfertModal] = useState(false)
  const [cibleTransfert, setCibleTransfert] = useState(null)
  const [transfertEnCours, setTransfertEnCours] = useState(false)
  const [erreurTransfert, setErreurTransfert] = useState('')
  const [transfertEnAttente, setTransfertEnAttente] = useState(null)
  const location = useLocation()
  const [aideTransfert] = useState(Boolean(location.state?.aideTransfert))
  const [reglagesOuverts, setReglagesOuverts] = useState(false)
  // Arrivée depuis « Supprimer le compte » : la zone du transfert s'ouvre.
  const [proprieteOuverte, setProprieteOuverte] = useState(aideTransfert)
  const sectionPropriete = useRef(null)

  const [editNomClinique, setEditNomClinique] = useState(false)
  const [nouveauNomClinique, setNouveauNomClinique] = useState('')
  const [envoiLogo, setEnvoiLogo] = useState(false)
  const [confirmRetraitLogo, setConfirmRetraitLogo] = useState(false)
  const champLogo = useRef(null)

  useEffect(() => {
    if (!teamId) return
    charger()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId])

  // Arrivée depuis la suppression du compte : on amène directement à la section.
  useEffect(() => {
    if (aideTransfert && !loading) sectionPropriete.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [aideTransfert, loading])

  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(t)
  }, [message])

  function signaler(type, texte) {
    setMessage({ type, texte })
  }

  async function charger() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }
    setUserId(user.id)

    const [{ data: eq, error: eqErreur }, { data: mems, error: memErreur }, { data: invits }, { data: transfert }] = await Promise.all([
      supabase.from('equipes').select('*').eq('id', teamId).single(),
      supabase.from('membres_equipe').select('*, profiles(nom, email, avatar_url)').eq('equipe_id', teamId),
      supabase.from('team_invitations').select('*').eq('team_id', teamId).eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('transferts_propriete').select('id, cible_id, cree_le').eq('equipe_id', teamId).eq('statut', 'en_attente').maybeSingle(),
    ])

    if (eqErreur || memErreur) signaler('erreur', "Impossible de charger l'équipe. Vérifie ta connexion.")

    setEquipe(eq || null)
    setMembres(mems || [])
    setInvitations(invits || [])
    setTransfertEnAttente(transfert && finTransfert(transfert) > new Date() ? transfert : null)
    setLoading(false)
  }

  /* ─── LOGO ────────────────────────────────────────────── */
  async function choisirLogo(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return

    if (!TYPES_LOGO.includes(fichier.type)) {
      signaler('erreur', 'Format non accepté. Utilise un PNG, un JPG, un SVG ou un WebP.')
      return
    }
    if (fichier.size > TAILLE_MAX_LOGO) {
      signaler('erreur', 'Fichier trop lourd, maximum 2 Mo.')
      return
    }

    setEnvoiLogo(true)
    try {
      const { blob, extension, contentType } = await preparerLogo(fichier)
      const chemin = `${teamId}/logo.${extension}`

      const { error: erreurUpload } = await supabase.storage
        .from(BUCKET_LOGOS)
        .upload(chemin, blob, { upsert: true, contentType, cacheControl: '3600' })
      if (erreurUpload) throw erreurUpload

      const { data: pub } = supabase.storage.from(BUCKET_LOGOS).getPublicUrl(chemin)
      const url = `${pub.publicUrl}?v=${Date.now()}`

      const { error: erreurMaj } = await supabase.from('equipes').update({ logo_url: url }).eq('id', teamId)
      if (erreurMaj) throw erreurMaj

      setEquipe(prev => ({ ...prev, logo_url: url }))
      signaler('succes', 'Logo mis à jour. Il apparaîtra sur tes prochains PDF.')
    } catch (err) {
      signaler('erreur', `Le logo n'a pas pu être envoyé. ${traduireErreur(err, '')}`.trim())
    } finally {
      setEnvoiLogo(false)
    }
  }

  async function retirerLogo() {
    setConfirmRetraitLogo(false)
    setEnvoiLogo(true)
    try {
      await supabase.storage.from(BUCKET_LOGOS).remove([`${teamId}/logo.png`, `${teamId}/logo.svg`])
      const { error } = await supabase.from('equipes').update({ logo_url: null }).eq('id', teamId)
      if (error) throw error
      setEquipe(prev => ({ ...prev, logo_url: null }))
      signaler('succes', 'Logo retiré.')
    } catch (err) {
      signaler('erreur', `Le logo n'a pas pu être retiré. ${traduireErreur(err, '')}`.trim())
    } finally {
      setEnvoiLogo(false)
    }
  }

  /* ─── NOM DE LA CLINIQUE ──────────────────────────────── */
  async function sauvegarderNomClinique() {
    const nom = nouveauNomClinique.trim()
    if (!nom) return
    const { error } = await supabase.from('equipes').update({ nom }).eq('id', teamId)
    if (error) {
      signaler('erreur', "Le nom n'a pas pu être enregistré.")
      return
    }
    setEquipe(prev => ({ ...prev, nom }))
    setEditNomClinique(false)
  }

  /* ─── SIÈGES ──────────────────────────────────────────────
     Une invitation en attente occupe une place : sans ça, on peut
     inviter dix personnes pour cinq sièges, et les dernières
     apprennent que l'équipe est pleine après avoir créé leur
     compte. Le compteur et la garde à l'envoi comptent donc les
     deux ensemble. */
  // Adresses des membres actuels : les inviter de nouveau ne sert à rien.
  const emailsMembres = new Set(membres.map(m => m.profiles?.email?.toLowerCase()).filter(Boolean))
  const estDejaMembre = (email) => emailsMembres.has(email.toLowerCase())

  /* Une invitation périmée ne peut plus être acceptée, et celle d'une
     personne déjà membre ne sert plus : elles ne retiennent aucun siège. */
  const invitationsVives = invitations.filter(i => !invitationExpiree(i.created_at) && !estDejaMembre(i.email))
  const occupes = membres.length + invitationsVives.length
  const siegesRestants = equipe?.max_membres ? equipe.max_membres - occupes : Infinity
  const plein = equipe?.max_membres ? occupes >= equipe.max_membres : false

  /* ─── INVITATIONS ─────────────────────────────────────── */
  function parseEmails(texte) {
    return [...new Set(
      texte.split(/[\s,;]+/)
        .map(e => e.trim().toLowerCase())
        .filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    )]
  }

  const emailsParsed = useMemo(() => parseEmails(emailsInput), [emailsInput])
  // Une personne déjà dans la clinique ne reçoit pas d'invitation.
  const dejaMembres = emailsParsed.filter(estDejaMembre)
  const aInviter = emailsParsed.filter(e => !estDejaMembre(e))

  // Fautes de frappe probables dans les adresses (ex. nom@gmial.com).
  const verifInvit = useSuggestionCourriel(emailsInput, texte => {
    const adresses = parseEmails(texte)
    return adresses
      .map(avant => ({ avant, apres: suggererCourriel(avant) }))
      .filter(s => s.apres && !adresses.includes(s.apres))
  })
  const suggestionsInvit = verifInvit.suggestion || []

  /* Les réinvitations d'une adresse déjà en attente ne prennent pas
     de siège supplémentaire : inviterUn remplace l'invitation. */
  const emailsEnAttente = new Set(invitationsVives.map(i => i.email))
  const nouveauxInvit = aInviter.filter(e => !emailsEnAttente.has(e)).length
  const depasseSieges = Boolean(equipe?.max_membres) && nouveauxInvit > siegesRestants
  const libelleEnvoi = aInviter.length > 1 ? `Envoyer ${aInviter.length} invitations` : "Envoyer l'invitation"

  function corrigerInvit(avant, apres) {
    setEmailsInput(texte => texte
      .split(/([\s,;]+)/)
      .map(morceau => (morceau.trim().toLowerCase() === avant ? apres : morceau))
      .join(''))
  }

  async function inviterUn(email, role) {
    await supabase.from('team_invitations').delete().eq('team_id', teamId).eq('email', email)

    const token = crypto.randomUUID()
    const { data: invitation, error } = await supabase.from('team_invitations').insert({
      team_id: teamId, email, role, invited_by: userId, token, status: 'pending',
    }).select('id').single()
    // La base refuse d'inviter un membre actuel (ex. arrivé entre-temps).
    if (error?.hint === 'deja_membre') return { ok: false, message: 'fait déjà partie de la clinique.' }
    if (error) return { ok: false, message: traduireErreur(error, "l'invitation n'a pas pu être créée.") }

    /* Le serveur retrouve l'adresse, le nom de la clinique et le lien
       à partir de l'invitation : rien d'autre ne lui est confié. */
    const { error: erreurCourriel } = await supabase.functions.invoke('send-invitation', {
      body: { invitationId: invitation.id },
    })
    // L'invitation existe, mais le courriel n'est pas parti : on le dit.
    if (erreurCourriel) return { ok: false, message: "invitation créée, mais le courriel n'a pas pu être envoyé" }
    return { ok: true }
  }

  async function inviter() {
    if (aInviter.length === 0 || envoi) return
    setErreurInvit('')

    // Le bouton est désactivé dans ce cas ; on revérifie par sécurité.
    if (depasseSieges) return
    // Faute de frappe probable pas encore vue : on la montre d'abord.
    if (verifInvit.doitConfirmer()) return

    setEnvoi(true)
    let envoyes = 0
    const erreurs = []
    setEnvoiProgress({ total: aInviter.length, envoyes: 0, erreurs: 0 })

    for (const email of aInviter) {
      const resultat = await inviterUn(email, roleInvit)
      if (resultat.ok) envoyes++
      else erreurs.push(`${email} : ${resultat.message}`)
      setEnvoiProgress({ total: aInviter.length, envoyes, erreurs: erreurs.length })
    }

    setEmailsInput('')
    verifInvit.reinitialiser()
    await charger()

    if (erreurs.length === 0) {
      setMsgSucces(`${envoyes} invitation${envoyes > 1 ? 's' : ''} envoyée${envoyes > 1 ? 's' : ''}.`)
      setTimeout(() => { setShowInviteModal(false); setMsgSucces('') }, 1800)
    } else if (envoyes === 0) {
      setErreurInvit(erreurs.join('\n'))
    } else {
      setErreurInvit(`${envoyes} envoyée${envoyes > 1 ? 's' : ''}. Échec :\n${erreurs.join('\n')}`)
    }
    setEnvoiProgress(null)
    setEnvoi(false)
  }

  async function renvoyerInvitation(invitation) {
    if (estDejaMembre(invitation.email)) {
      signaler('erreur', `${invitation.email} fait déjà partie de la clinique.`)
      return
    }
    const resultat = await inviterUn(invitation.email, invitation.role)
    if (resultat.ok) signaler('succes', `Invitation renvoyée à ${invitation.email}.`)
    else signaler('erreur', `Échec du renvoi : ${resultat.message}`)
    charger()
  }

  async function annulerInvitation(id) {
    const { error } = await supabase.from('team_invitations').delete().eq('id', id)
    if (error) {
      signaler('erreur', "L'invitation n'a pas pu être annulée.")
      return
    }
    setInvitations(prev => prev.filter(i => i.id !== id))
  }

  /* ─── MEMBRES ─────────────────────────────────────────── */
  async function changerRole(membre, nouveauRole) {
    const { error } = await supabase.rpc('changer_role_membre', {
      membre_user_id: membre.user_id,
      equipe_id_param: teamId,
      nouveau_role: nouveauRole,
    })
    if (error) {
      signaler('erreur', "Le rôle n'a pas pu être modifié.")
      return
    }
    setMembres(prev => prev.map(m => m.id === membre.id ? { ...m, role: nouveauRole } : m))
    setMembreGere(prev => prev && prev.id === membre.id ? { ...prev, role: nouveauRole } : prev)
    signaler('succes', `${membre.profiles?.nom || 'Ce membre'} est maintenant ${libelleRole(nouveauRole).toLowerCase()}.`)
  }

  async function revoquerMembre(membre) {
    // Un deuxième appui pendant l'envoi relançait tout, et le courriel partait deux fois.
    if (revocationEnCours) return
    setRevocationEnCours(true)
    // La fonction serveur révoque l'accès, puis prévient la personne par courriel.
    const { error } = await supabase.functions.invoke('revoquer-membre', {
      body: { membre_user_id: membre.user_id, equipe_id: teamId },
    })
    setRevocationEnCours(false)
    if (error) {
      signaler('erreur', "L'accès n'a pas pu être révoqué. Rien n'a été modifié.")
      setConfirmRevoquer(null)
      return
    }
    signaler('succes', 'Accès révoqué.')
    setMembres(prev => prev.filter(m => m.id !== membre.id))
    setConfirmRevoquer(null)
    setMembreGere(null)
  }

  async function effectuerTransfert() {
    if (!cibleTransfert || transfertEnCours) return
    setTransfertEnCours(true)
    setErreurTransfert('')

    const { data, error } = await supabase.functions.invoke('transferer-propriete', {
      body: { action: 'demander', equipe_id: teamId, cible_id: cibleTransfert.user_id },
    })

    if (error || data?.error) {
      const corps = error ? await error.context?.json?.().catch(() => null) : null
      setErreurTransfert(data?.error || corps?.error || 'Une erreur est survenue. Veuillez réessayer.')
      setTransfertEnCours(false)
      return
    }

    const nom = cibleTransfert.profiles?.nom || 'Ce membre'
    setTransfertEnAttente(data.transfert)
    setShowTransfertModal(false)
    setCibleTransfert(null)
    setMembreGere(null)
    setTransfertEnCours(false)
    signaler('succes', `Demande envoyée à ${nom}. Le transfert se fera dès que ${nom} aura entré sa carte de crédit.`)
  }

  function fermerTransfert() {
    setShowTransfertModal(false)
    setCibleTransfert(null)
    setErreurTransfert('')
  }

  async function annulerTransfert() {
    const { error } = await supabase.functions.invoke('transferer-propriete', {
      body: { action: 'annuler', equipe_id: teamId },
    })
    if (error) {
      signaler('erreur', "La demande n'a pas pu être annulée. Réessayez.")
      return
    }
    setTransfertEnAttente(null)
    signaler('succes', 'Demande de transfert annulée.')
  }

  /* ─── LISTE UNIFIÉE ───────────────────────────────────────
     Membres et invitations répondent à la même question, « qui est
     dans mon équipe ». Une invitation est une personne avec un
     statut différent, pas une catégorie séparée. */
  const elements = useMemo(() => {
    const lignes = [
      ...membres.map(m => ({
        cle: `m-${m.id}`,
        type: 'membre',
        donnee: m,
        nom: m.profiles?.nom || 'Sans nom',
        recherchable: `${m.profiles?.nom || ''} ${m.profiles?.email || ''}`,
        tri: ORDRE_ROLE[m.role] ?? 3,
      })),
      ...invitations.map(i => ({
        cle: `i-${i.id}`,
        type: 'invitation',
        donnee: i,
        nom: i.email,
        recherchable: i.email,
        tri: 4,
      })),
    ]

    lignes.sort((a, b) => a.tri - b.tri || a.nom.localeCompare(b.nom))

    const q = sansAccent(recherche.trim())
    if (!q) return lignes
    return lignes.filter(l => sansAccent(l.recherchable).includes(q))
  }, [membres, invitations, recherche])

  /* ─── RENDU ───────────────────────────────────────────── */
  if (chargement) return null
  if (roleEquipe !== 'admin' && roleEquipe !== 'proprietaire') return <Navigate to="/equipe" replace />

  if (loading) {
    return (
      <div className="equipe-page">
        <div className="equipe-carte equipe-squelette" />
        <div className="equipe-carte equipe-squelette" />
        <div className="equipe-carte equipe-squelette equipe-squelette--haute" />
      </div>
    )
  }

  const estProprietaire = roleEquipe === 'proprietaire'
  const afficherRecherche = membres.length + invitations.length > SEUIL_RECHERCHE

  return (
    <div className="equipe-page">

      {message && (
        <div className={`equipe-message ${message.type}`}>
          <i className={`ti ti-${message.type === 'erreur' ? 'alert-circle' : 'circle-check'}`}></i>
          <span>{message.texte}</span>
        </div>
      )}

      {/* ═══ CLINIQUE ═══
           « Modifier » ouvre le nom et le logo juste en dessous. */}
      <div className="eqg-carte eqg-clinique">
        <span className="equipe-bandeau-logo">
          {equipe?.logo_url
            ? <img src={equipe.logo_url} alt="" />
            : <i className="ti ti-building-hospital"></i>}
        </span>
        <span className="eqg-textes">
          <b>{equipe?.nom || 'Clinique'}</b>
          <small>{equipe?.logo_url ? 'Logo affiché sur tes PDF' : 'Ajoute ton logo pour tes PDF'}</small>
        </span>
        <button
          type="button"
          className="nt-lien"
          onClick={() => setReglagesOuverts(o => !o)}
          aria-expanded={reglagesOuverts}
          aria-controls="reglages-clinique"
        >
          {reglagesOuverts ? 'Fermer' : <><i className="ti ti-pencil" aria-hidden="true"></i>Modifier</>}
        </button>
      </div>

      {/* ═══ NOM ET LOGO (sous la carte de la clinique) ═══ */}
      {reglagesOuverts && (
        <div className="equipe-reglages" id="reglages-clinique">
          <div className="equipe-reglages-section">
            <span className="equipe-carte-titre">Nom et logo</span>
            <div className="equipe-clinique">
              <div className="equipe-logo">
                {equipe?.logo_url
                  ? <img src={equipe.logo_url} alt="Logo de la clinique" />
                  : <i className="ti ti-building-hospital"></i>}
              </div>

              <div className="equipe-clinique-textes">
                {editNomClinique ? (
                  <div className="equipe-edition-nom">
                    <input
                      className="form-input"
                      value={nouveauNomClinique}
                      onChange={e => setNouveauNomClinique(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') sauvegarderNomClinique()
                        if (e.key === 'Escape') setEditNomClinique(false)
                      }}
                      autoFocus
                    />
                    <button className="equipe-lien" onClick={sauvegarderNomClinique}>Enregistrer</button>
                    <button className="equipe-lien discret" onClick={() => setEditNomClinique(false)}>Annuler</button>
                  </div>
                ) : (
                  <>
                    <span className="equipe-clinique-nom">{equipe?.nom || 'Clinique'}</span>
                    <button className="equipe-lien" onClick={() => { setNouveauNomClinique(equipe?.nom || ''); setEditNomClinique(true) }}>
                      Renommer
                    </button>
                  </>
                )}
              </div>
            </div>

            <p className="equipe-aide">
              Le logo remplace le symbole Adjuvet en haut de tes PDF. Utilise un PNG, JPG ou SVG, 2 Mo maximum.
              Un logo carré sur fond blanc ou transparent donne le meilleur résultat.
            </p>

            <div className="equipe-actions-logo">
              <input
                ref={champLogo}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={choisirLogo}
                style={{ display: 'none' }}
              />
              <button className="equipe-btn-secondaire" onClick={() => champLogo.current?.click()} disabled={envoiLogo}>
                <i className="ti ti-upload"></i>
                {envoiLogo ? 'Envoi...' : equipe?.logo_url ? 'Remplacer le logo' : 'Ajouter un logo'}
              </button>
              {equipe?.logo_url && (
                <button className="equipe-lien danger" onClick={() => setConfirmRetraitLogo(true)} disabled={envoiLogo}>
                  Retirer
                </button>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ═══ MEMBRES ═══ */}
      <div className="eqg-section">
        <span>Membres</span>
        {equipe?.max_membres && (
          <span className={`eqg-sieges${plein ? ' plein' : ''}`}>
            {occupes} sur {equipe.max_membres} sièges{plein ? ' · complet' : ` · ${siegesRestants} libre${siegesRestants > 1 ? 's' : ''}`}
          </span>
        )}
      </div>

      {/* ═══ RECHERCHE ═══ */}
      {afficherRecherche && (
        <div className="equipe-recherche">
          <i className="ti ti-search"></i>
          <input
            type="text"
            value={recherche}
            onChange={e => setRecherche(e.target.value)}
            placeholder="Rechercher une personne..."
          />
          {recherche && (
            <button type="button" onClick={() => setRecherche('')} aria-label="Effacer">
              <i className="ti ti-x"></i>
            </button>
          )}
        </div>
      )}

      {/* ═══ LISTE UNIFIÉE ═══ */}
      <div className="equipe-liste">
        {elements.length === 0 && (
          <p className="equipe-aide" style={{ textAlign: 'center', padding: '18px 0' }}>
            Aucune personne ne correspond à cette recherche.
          </p>
        )}

        {elements.map(ligne => {
          if (ligne.type === 'membre') {
            const m = ligne.donnee
            const cestMoi = m.user_id === userId
            const gerable = m.role !== 'proprietaire' && !cestMoi
            return (
              <div key={ligne.cle} className="equipe-membre">
                <PastilleMembre userId={m.user_id} nom={m.profiles?.nom} avatarUrl={m.profiles?.avatar_url} taille={40} />
                <div className="equipe-membre-textes">
                  <span className="equipe-membre-nom">
                    {m.profiles?.nom || 'Sans nom'}
                    {cestMoi && <span className="equipe-membre-moi">toi</span>}
                  </span>
                  {m.profiles?.email && (
                    <span className="equipe-membre-mail">{m.profiles.email}</span>
                  )}
                </div>

                {gerable ? (
                  <button
                    className={`equipe-role ${m.role}`}
                    onClick={() => setMembreGere(m)}
                    aria-label={`Modifier le rôle de ${m.profiles?.nom || 'ce membre'}`}
                  >
                    {libelleRole(m.role)}
                    <i className="ti ti-chevron-down"></i>
                  </button>
                ) : (
                  <span className={`equipe-role fixe ${m.role}`}>{libelleRole(m.role)}</span>
                )}
              </div>
            )
          }

          const inv = ligne.donnee
          const expiree = invitationExpiree(inv.created_at)
          // La personne a rejoint la clinique autrement : l'invitation ne sert plus.
          const obsolete = estDejaMembre(inv.email)
          return (
            <div key={ligne.cle} className="equipe-membre">
              <div className="equipe-membre-avatar attente">
                <i className="ti ti-mail"></i>
              </div>
              <div className="equipe-membre-textes">
                <span className="equipe-membre-nom">{inv.email}</span>
                <span className="equipe-membre-mail">
                  <span className={`equipe-statut ${expiree || obsolete ? 'vieille' : ''}`}>
                    {obsolete ? 'Déjà membre' : expiree ? 'Expirée' : 'Invitation'} · {depuis(inv.created_at)}
                  </span>
                  {' '}{libelleRole(inv.role)}
                </span>
              </div>
              <div className="equipe-invitation-actions">
                {!obsolete && <button className="equipe-lien" onClick={() => renvoyerInvitation(inv)}>Renvoyer</button>}
                <button className="equipe-lien danger" onClick={() => annulerInvitation(inv.id)}>Annuler</button>
              </div>
            </div>
          )
        })}
      </div>

      <button
        type="button"
        className="eqg-inviter"
        onClick={() => plein ? navigate('/abonnement') : setShowInviteModal(true)}
      >
        <span className="eqg-inviter-plus"><i className={`ti ti-${plein ? 'arrow-up' : 'plus'}`} aria-hidden="true"></i></span>
        {plein ? (estProprietaire ? 'Ajouter des sièges pour inviter' : 'Tous les sièges sont occupés') : 'Inviter une personne'}
        {!plein && equipe?.max_membres && (
          <small>{siegesRestants} siège{siegesRestants > 1 ? 's' : ''} libre{siegesRestants > 1 ? 's' : ''}</small>
        )}
      </button>
      {invitationsVives.length > 0 && (
        <p className="equipe-aide" style={{ margin: '2px 2px 0' }}>
          Une invitation réserve un siège tant qu'elle n'est pas acceptée ou annulée.
        </p>
      )}

      {/* ═══ À SAVOIR ═══ */}
      <div className="eqg-section"><span>À savoir</span></div>
      <details className="eqg-accordeon">
        <summary>
          <i className="ti ti-shield" aria-hidden="true"></i>
          Rôles : propriétaire, admin, membre
          <i className="ti ti-chevron-down eqg-chevron" aria-hidden="true"></i>
        </summary>
        <ul>
          <li><b>Propriétaire</b> : gère l'abonnement et peut transférer la clinique.</li>
          <li><b>Admin</b> : invite, retire et change les rôles ; épingle au babillard.</li>
          <li><b>Membre</b> : consulte les protocoles et les monographies de l'équipe sans pouvoir les modifier.</li>
        </ul>
      </details>

      {/* ═══ ZONE SENSIBLE ═══ */}
      {estProprietaire && (
        <>
          <div className="eqg-section"><span>Zone sensible</span></div>
          <div className="eqg-carte eqg-sensible" ref={sectionPropriete}>
            <button
              type="button"
              className="eqg-sensible-tete"
              onClick={() => setProprieteOuverte(o => !o)}
              aria-expanded={proprieteOuverte}
            >
              <span className="eqg-couronne"><i className="ti ti-crown" aria-hidden="true"></i></span>
              <span className="eqg-textes">
                <b>Transférer la propriété</b>
                <small>
                  {transfertEnAttente
                    ? 'Un transfert est en attente.'
                    : membres.some(m => m.user_id !== userId)
                      ? 'L\'abonnement passera au nom de la personne choisie.'
                      : 'Invite d\'abord la future personne propriétaire.'}
                </small>
              </span>
              <i className={`ti ti-chevron-${proprieteOuverte ? 'up' : 'down'}`} aria-hidden="true"></i>
            </button>
            {proprieteOuverte && (
              <div className="eqg-sensible-corps">
          {estProprietaire && (
            <div className="equipe-reglages-section">
              <p style={{ fontSize: 14, color: 'var(--text-primary)', margin: 0 }}>
                Propriétaire : <strong>toi</strong>
              </p>

              {aideTransfert && !transfertEnAttente && (
                <div className="equipe-avertissement">
                  <p>
                    Pour supprimer ton compte sans toucher aux données de la clinique, transfère
                    d'abord la propriété à un membre de l'équipe.
                  </p>
                </div>
              )}

              {transfertEnAttente ? (
                <div className="equipe-avertissement">
                  <span className="equipe-carte-titre">Transfert en attente</span>
                  <p>
                    {membres.find(m => m.user_id === transfertEnAttente.cible_id)?.profiles?.nom || 'Le membre choisi'} doit
                    accepter et entrer sa carte de crédit. La demande expire le {formaterDateLongue(finTransfert(transfertEnAttente))}.
                  </p>
                  <button className="equipe-lien danger" onClick={annulerTransfert}>Annuler la demande</button>
                </div>
              ) : membres.some(m => m.user_id !== userId) ? (
                <>
                  <p className="equipe-aide" style={{ margin: 0 }}>
                    La personne choisie entrera sa propre carte : l'abonnement passera à son nom et le
                    tien s'arrêtera à la fin de la période déjà payée. Tu resteras dans l'équipe comme admin.
                  </p>
                  <button className="equipe-btn-secondaire" onClick={() => setShowTransfertModal(true)}>
                    <i className="ti ti-arrows-exchange"></i> Transférer la propriété
                  </button>
                </>
              ) : (
                <p className="equipe-aide" style={{ margin: 0 }}>
                  Pour transférer la propriété, invite d'abord la personne qui deviendra propriétaire.
                </p>
              )}
            </div>
          )}
              </div>
            )}
          </div>
        </>
      )}

      {/* ═══ POPUP GESTION D'UN MEMBRE ═══ */}
      {membreGere && (
        <div className="popup-overlay" onClick={() => setMembreGere(null)}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div className="popup-header">
              <span>{membreGere.profiles?.nom || 'Membre'}</span>
              <button className="popup-close" onClick={() => setMembreGere(null)}>✕</button>
            </div>

            <div className="equipe-gestion">
              <div className="equipe-gestion-section">
                <span className="equipe-carte-titre">Rôle</span>
                <div className="toggle-groupe">
                  <button
                    className={`toggle-btn ${membreGere.role === 'membre' ? 'actif' : ''}`}
                    onClick={() => changerRole(membreGere, 'membre')}
                  >
                    Membre
                  </button>
                  <button
                    className={`toggle-btn ${membreGere.role === 'admin' ? 'actif' : ''}`}
                    onClick={() => changerRole(membreGere, 'admin')}
                  >
                    Admin
                  </button>
                </div>
              </div>

              <button className="equipe-btn-danger" onClick={() => setConfirmRevoquer(membreGere)}>
                <i className="ti ti-user-x"></i> Révoquer l'accès
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ POPUP INVITATION ═══ */}
      {showInviteModal && (
        <div className="popup-overlay" onClick={() => { setShowInviteModal(false); setEmailsInput(''); verifInvit.reinitialiser(); setErreurInvit(''); setMsgSucces('') }}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div className="popup-header">
              <span>Inviter une personne</span>
              <button className="popup-close" onClick={() => { setShowInviteModal(false); setEmailsInput(''); verifInvit.reinitialiser(); setErreurInvit(''); setMsgSucces('') }}>✕</button>
            </div>

            <div className="equipe-gestion">
              {equipe?.max_membres && (
                <p className="equipe-aide">
                  {siegesRestants > 0
                    ? `${siegesRestants} siège${siegesRestants > 1 ? 's' : ''} disponible${siegesRestants > 1 ? 's' : ''}.`
                    : 'Aucun siège disponible.'}
                </p>
              )}

              <div style={{ position: 'relative' }}>
                <i className="ti ti-mail" style={{
                  position: 'absolute', left: 12, top: 13,
                  color: 'var(--text-hint)', fontSize: 16, pointerEvents: 'none',
                }}></i>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="adresse@clinique.com, autre@email.com..."
                  value={emailsInput}
                  onChange={e => { setEmailsInput(e.target.value); setErreurInvit('') }}
                  style={{ paddingLeft: 36 }}
                />
              </div>

              {emailsParsed.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {emailsParsed.map(e => (
                    <span key={e} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      fontSize: 12, fontWeight: 600, padding: '4px 10px', borderRadius: 999,
                      ...(estDejaMembre(e)
                        ? { background: 'var(--bg-secondary)', color: 'var(--text-hint)', border: '1px solid var(--border)', textDecoration: 'line-through' }
                        : { background: 'rgba(37,77,86,0.08)', color: 'var(--primary)', border: '1px solid rgba(37,77,86,0.2)' }),
                    }}>
                      <i className={`ti ${estDejaMembre(e) ? 'ti-user-check' : 'ti-circle-check'}`} style={{ fontSize: 11 }}></i>
                      {e}
                    </span>
                  ))}
                </div>
              )}

              {dejaMembres.length > 0 && (
                <div className="equipe-message succes" role="status">
                  <i className="ti ti-user-check"></i>
                  <span>
                    Déjà dans la clinique : {dejaMembres.join(', ')}. {dejaMembres.length > 1 ? 'Ces personnes ne recevront' : 'Cette personne ne recevra'} pas d'invitation.
                  </span>
                </div>
              )}

              {suggestionsInvit.map((s, i) => (
                <SuggestionCourriel
                  key={s.avant}
                  suggestion={s.apres}
                  avant={emailsParsed.length > 1 ? s.avant : undefined}
                  onCorriger={() => corrigerInvit(s.avant, s.apres)}
                  avertie={verifInvit.avertie && i === suggestionsInvit.length - 1}
                  bouton={libelleEnvoi}
                />
              ))}

              {/* Plus d'adresses que de sièges libres : on le dit avant l'envoi. */}
              {depasseSieges && (
                <div className="equipe-message erreur" role="alert">
                  <i className="ti ti-alert-circle"></i>
                  <span>
                    {siegesRestants > 0
                      ? `Il reste ${siegesRestants} siège${siegesRestants > 1 ? 's' : ''} libre${siegesRestants > 1 ? 's' : ''} pour ${nouveauxInvit} nouvelles adresses. Retirez ${nouveauxInvit - siegesRestants} adresse${nouveauxInvit - siegesRestants > 1 ? 's' : ''}`
                      : 'Tous les sièges sont occupés, invitations en attente comprises. Annulez une invitation'}
                    {estProprietaire ? (
                      <>
                        {' ou '}
                        <button
                          type="button"
                          onClick={() => navigate('/abonnement')}
                          style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 700, color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}
                        >
                          ajoutez des sièges
                        </button>
                        .
                      </>
                    ) : '. Seul le propriétaire peut ajouter des sièges.'}
                  </span>
                </div>
              )}

              <div>
                <span className="equipe-carte-titre">Rôle attribué</span>
                <div className="toggle-groupe" style={{ marginTop: 6 }}>
                  <button className={`toggle-btn ${roleInvit === 'membre' ? 'actif' : ''}`} onClick={() => setRoleInvit('membre')}>Membre</button>
                  <button className={`toggle-btn ${roleInvit === 'admin' ? 'actif' : ''}`} onClick={() => setRoleInvit('admin')}>Admin</button>
                </div>
                <div style={{
                  marginTop: 8, padding: '10px 12px', borderRadius: 10,
                  background: 'var(--bg-secondary)', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5,
                }}>
                  {roleInvit === 'membre'
                    ? <><i className="ti ti-eye" style={{ marginRight: 6, color: 'var(--text-hint)' }}></i>Consulte les protocoles et médicaments de l'équipe. Ne peut pas les ajouter ni les modifier, et ne peut pas gérer les membres.</>
                    : <><i className="ti ti-shield-check" style={{ marginRight: 6, color: 'var(--primary)' }}></i>Peut ajouter et modifier les médicaments et protocoles de labo, inviter des membres, modifier les rôles et gérer les réglages de la clinique.</>
                  }
                </div>
              </div>

              {envoiProgress && (
                <p className="equipe-aide">
                  Envoi en cours, {envoiProgress.envoyes + envoiProgress.erreurs} sur {envoiProgress.total}
                </p>
              )}

              {erreurInvit && (
                <div className="equipe-message erreur" style={{ whiteSpace: 'pre-line' }}>
                  <i className="ti ti-alert-circle"></i><span>{erreurInvit}</span>
                </div>
              )}

              {msgSucces && (
                <div className="equipe-message succes">
                  <i className="ti ti-circle-check"></i><span>{msgSucces}</span>
                </div>
              )}

              <button className="equipe-btn-primaire" onClick={inviter} disabled={aInviter.length === 0 || envoi || depasseSieges}>
                {envoi ? 'Envoi en cours...' : libelleEnvoi}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ POPUP TRANSFERT ═══ */}
      {showTransfertModal && (
        <div className="popup-overlay" onClick={() => { if (!transfertEnCours) fermerTransfert() }}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div className="popup-header">
              <span>Transférer la propriété</span>
              <button className="popup-close" onClick={fermerTransfert} disabled={transfertEnCours}>✕</button>
            </div>

            {!cibleTransfert ? (
              <div className="equipe-gestion">
                <p className="equipe-aide" style={{ margin: 0 }}>Qui deviendra propriétaire de la clinique ?</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {membres.filter(m => m.user_id !== userId).map(m => (
                    <button
                      key={m.user_id}
                      className="equipe-membre"
                      onClick={() => setCibleTransfert(m)}
                      style={{ width: '100%', textAlign: 'left', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}
                    >
                      <div className="equipe-membre-avatar">
                        {m.profiles?.avatar_url
                          ? <img src={m.profiles.avatar_url} alt="" />
                          : (m.profiles?.nom || '?').trim().charAt(0).toUpperCase()}
                      </div>
                      <div className="equipe-membre-textes">
                        <span className="equipe-membre-nom">{m.profiles?.nom || 'Sans nom'}</span>
                        {m.profiles?.email && <span className="equipe-membre-mail">{m.profiles.email}</span>}
                      </div>
                      <i className="ti ti-chevron-right" style={{ marginLeft: 'auto', color: 'var(--text-hint)' }}></i>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="equipe-gestion">
                <div className="equipe-centre">
                  <i className="ti ti-arrows-exchange equipe-icone-grande"></i>
                  <p className="equipe-centre-titre">Transférer à {cibleTransfert.profiles?.nom}?</p>
                  <p className="equipe-aide">
                    {cibleTransfert.profiles?.nom} recevra une demande par courriel et dans l'application.
                    Elle expire dans 7 jours.
                  </p>
                </div>

                <div className="equipe-avertissement">
                  <span className="equipe-carte-titre">Facturation</span>
                  <p>
                    Le transfert se fera seulement quand {cibleTransfert.profiles?.nom} aura entré sa propre
                    carte de crédit. L'abonnement de la clinique passera alors à son nom, et le tien
                    s'arrêtera à la fin de la période déjà payée, sans autre prélèvement. Tu deviendras admin.
                  </p>
                </div>

                {erreurTransfert && (
                  <div className="equipe-message erreur">
                    <i className="ti ti-alert-circle"></i><span>{erreurTransfert}</span>
                  </div>
                )}

                <div className="popup-actions-centrees">
                  <button className="equipe-btn-secondaire" style={{ flex: 1 }} onClick={() => { setCibleTransfert(null); setErreurTransfert('') }} disabled={transfertEnCours}>
                    Retour
                  </button>
                  <button className="equipe-btn-primaire" style={{ flex: 1 }} onClick={effectuerTransfert} disabled={transfertEnCours}>
                    {transfertEnCours ? 'Envoi...' : 'Envoyer la demande'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ CONFIRMATION RÉVOCATION ═══ */}
      {confirmRevoquer && (
        <div className="popup-overlay" onClick={() => { if (!revocationEnCours) setConfirmRevoquer(null) }}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div className="equipe-centre">
              <i className="ti ti-user-x equipe-icone-grande danger"></i>
              <p className="equipe-centre-titre">Révoquer cet accès?</p>
              <p className="equipe-aide">
                {confirmRevoquer.profiles?.nom || 'Ce membre'} perdra l'accès au forfait équipe et repassera au forfait gratuit.
              </p>
            </div>
            <div className="popup-actions-centrees">
              <button className="equipe-btn-secondaire" style={{ flex: 1 }} onClick={() => setConfirmRevoquer(null)} disabled={revocationEnCours}>Annuler</button>
              <button className="equipe-btn-danger" style={{ flex: 1 }} onClick={() => revoquerMembre(confirmRevoquer)} disabled={revocationEnCours}>
                {revocationEnCours ? 'Révocation...' : 'Révoquer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ CONFIRMATION RETRAIT DU LOGO ═══ */}
      {confirmRetraitLogo && (
        <div className="popup-overlay" onClick={() => setConfirmRetraitLogo(false)}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div className="equipe-centre">
              <i className="ti ti-photo-off equipe-icone-grande"></i>
              <p className="equipe-centre-titre">Retirer le logo?</p>
              <p className="equipe-aide">Vos prochains PDF reprendront le symbole Adjuvet.</p>
            </div>
            <div className="popup-actions-centrees">
              <button className="equipe-btn-secondaire" style={{ flex: 1 }} onClick={() => setConfirmRetraitLogo(false)}>Annuler</button>
              <button className="equipe-btn-danger" style={{ flex: 1 }} onClick={retirerLogo}>Retirer</button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
