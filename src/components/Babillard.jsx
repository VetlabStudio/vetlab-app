import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { useProfil } from '../context/ProfilContext'
import { t } from '../lib/i18n'
import { correspond } from '../lib/recherche'
import { couleursEtiquettes, nomEtiquette, dateRelative, PAPIER } from '../lib/notes'
import { derniereVisiteBabillard, noterVisiteBabillard } from '../lib/equipe'
import EditeurNote from './EditeurNote'
import CarteNote from './CarteNote'

/* Babillard de l'équipe : messages partagés, en liste (auteur et date en
   haut de chaque message), avec le même style que les notes personnelles
   (coin plié, étiquettes, éditeur plein écran). Un point violet marque les
   messages des collègues publiés depuis ta dernière visite.
   - Chacun modifie ses propres notes ; celles des collègues s'ouvrent
     en lecture seule.
   - Les admins et le propriétaire épinglent ; l'auteur ou un admin
     archive et supprime.
   - @nom ou @equipe dans une nouvelle note avertit les membres.
   - Une note non épinglée part aux archives après 90 jours. */

const TOUTES = '__toutes'
const SANS = '__sans'

// Texte d'une note, avec les mentions @ en couleur.
export function RenduContenu({ texte, membres }) {
  if (!texte) return null
  /* Les noms des membres d'abord, les plus longs en premier, pour garder
     en entier « Jean-Maxime », « PèreNoëlSecret » ou « Marie Tremblay ».
     \w ne connaît ni les accents ni les traits d'union : un ancien membre
     retombe sur un seul mot, accents compris. */
  const noms = ['equipe', ...membres.map(m => m.profiles?.nom).filter(Boolean)]
    .sort((a, b) => b.length - a.length)
    .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const regex = new RegExp(`(?<![\\p{L}\\p{N}])@(?:(?:${noms.join('|')})(?![\\p{L}\\p{N}_-])|[\\p{L}\\p{N}_-]+)`, 'gu')
  const parts = []
  let lastIndex = 0
  let match
  while ((match = regex.exec(texte)) !== null) {
    if (match.index > lastIndex) parts.push(texte.slice(lastIndex, match.index))
    parts.push({ mention: match[0] })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < texte.length) parts.push(texte.slice(lastIndex))
  return parts.map((part, i) =>
    typeof part === 'string'
      ? part
      : <span key={i} className="nt-mention">{part.mention}</span>
  )
}

export default function Babillard() {
  const { teamId, roleEquipe } = useProfil()
  // Dernière visite avant celle-ci : ce qui est plus récent est « nouveau ».
  const [depuis] = useState(() => (teamId ? derniereVisiteBabillard(teamId) : null))
  const [rechercheOuverte, setRechercheOuverte] = useState(false)
  const estGestion = roleEquipe === 'admin' || roleEquipe === 'proprietaire'
  const [notes, setNotes] = useState([])
  const [membres, setMembres] = useState([])
  const [chargementEnCours, setLoading] = useState(true)
  const loading = Boolean(teamId) && chargementEnCours
  const [userId, setUserId] = useState(null)
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState(TOUTES)
  const [editeur, setEditeur] = useState(null) // { note } ; note null = nouvelle
  const [archivesOuvertes, setArchivesOuvertes] = useState(false)
  const [archives, setArchives] = useState([])
  const [chargementArchives, setChargementArchives] = useState(false)
  const [rechercheArchives, setRechercheArchives] = useState('')
  // Incrémenté pour relire le babillard (temps réel ou après une action).
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!teamId) return
    let actif = true
    async function charger() {
      const { data: { user } } = await supabase.auth.getUser()

      const limite90j = new Date()
      limite90j.setDate(limite90j.getDate() - 90)
      await supabase.from('babillard_messages')
        .update({ archived: true })
        .eq('team_id', teamId)
        .eq('archived', false)
        .eq('epingle', false)
        .lt('created_at', limite90j.toISOString())

      const [{ data: msgs }, { data: mems }] = await Promise.all([
        supabase.from('babillard_messages')
          .select('*, profiles(nom, avatar_url)')
          .eq('team_id', teamId)
          .eq('archived', false)
          .order('created_at', { ascending: false }),
        supabase.from('membres_equipe')
          .select('user_id, profiles(nom, avatar_url)')
          .eq('equipe_id', teamId),
      ])

      if (!actif) return
      noterVisiteBabillard(teamId)
      setUserId(user.id)
      setNotes(msgs || [])
      setMembres(mems || [])
      setLoading(false)
    }
    charger()
    return () => { actif = false }
  }, [teamId, version])

  // Temps réel : une modification par un collègue relit le babillard.
  useEffect(() => {
    if (!teamId) return
    const channel = supabase
      .channel('babillard-' + teamId + '-' + Date.now())
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'babillard_messages',
        filter: `team_id=eq.${teamId}`,
      }, () => setVersion(v => v + 1))
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [teamId])

  async function chargerArchives() {
    setChargementArchives(true)
    const { data } = await supabase
      .from('babillard_messages')
      .select('*, profiles(nom, avatar_url)')
      .eq('team_id', teamId)
      .eq('archived', true)
      .order('created_at', { ascending: false })
    setArchives(data || [])
    setChargementArchives(false)
  }

  // Les couleurs des étiquettes tiennent compte des archives, pour qu'une
  // étiquette garde sa couleur quand on les affiche.
  const carte = useMemo(() => couleursEtiquettes([...notes, ...archives]), [notes, archives])

  const etiquettes = useMemo(() => {
    const compte = new Map()
    for (const n of notes) {
      const nom = nomEtiquette(n)
      if (nom) compte.set(nom, (compte.get(nom) || 0) + 1)
    }
    return [...compte].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([nom, n]) => ({ nom, n }))
  }, [notes])
  const sansEtiquette = notes.filter(n => !nomEtiquette(n)).length
  const filtreValide = filtre === TOUTES || (filtre === SANS ? sansEtiquette > 0 : etiquettes.some(e => e.nom === filtre))
  const filtreActif = filtreValide ? filtre : TOUTES

  const correspondRecherche = (n, q) => !q.trim()
    || [n.titre, n.contenu, nomEtiquette(n), n.profiles?.nom].some(x => correspond(x, q))
  const visibles = notes.filter(n => {
    const nom = nomEtiquette(n)
    if (filtreActif === SANS && nom) return false
    if (filtreActif !== TOUTES && filtreActif !== SANS && nom !== filtreActif) return false
    return correspondRecherche(n, recherche)
  })
  const epinglees = visibles.filter(n => n.epingle)
  const autres = visibles.filter(n => !n.epingle)
  const archivesVisibles = archives.filter(n => correspondRecherche(n, rechercheArchives))

  const membresMentions = membres
    .filter(m => m.profiles?.nom)
    .map(m => ({ id: m.user_id, nom: m.profiles.nom }))
  const rendu = texte => <RenduContenu texte={texte} membres={membres} />
  const auteur = n => n.profiles?.nom || t('Membre')
  const pied = n => `${auteur(n)} · ${dateRelative(n.created_at)}`

  // ─── Actions ───
  async function publier(valeurs) {
    const { data: { user } } = await supabase.auth.getUser()
    const tagEquipe = valeurs.contenu.includes('@equipe')
    const taggedIds = tagEquipe
      ? membres.filter(m => m.user_id !== user.id).map(m => m.user_id)
      : membres.filter(m => m.profiles?.nom && valeurs.contenu.includes('@' + m.profiles.nom)).map(m => m.user_id)

    const { data: nouvelle, error } = await supabase.from('babillard_messages').insert({
      team_id: teamId,
      user_id: user.id,
      ...valeurs,
      ...(taggedIds.length > 0 ? { tags: taggedIds } : {}),
    }).select('id').single()
    if (error) return false

    if (taggedIds.length > 0) {
      // Le texte de la notification est composé par le serveur.
      await supabase.functions.invoke('send-notification', {
        body: {
          recipients: taggedIds,
          type: 'tag_babillard',
          reference_type: 'babillard',
          reference_id: nouvelle?.id || null,
        },
      })
    }
    setEditeur(null)
    setVersion(v => v + 1)
    return true
  }

  async function modifier(note, valeurs) {
    const { error } = await supabase.from('babillard_messages')
      .update({ ...valeurs, updated_at: new Date().toISOString() })
      .eq('id', note.id)
    if (error) return false
    setNotes(prev => prev.map(n => (n.id === note.id ? { ...n, ...valeurs } : n)))
    setEditeur(null)
    return true
  }

  async function supprimer(note) {
    const { error } = await supabase.from('babillard_messages').delete().eq('id', note.id)
    if (error) return false
    setNotes(prev => prev.filter(n => n.id !== note.id))
    setArchives(prev => prev.filter(n => n.id !== note.id))
    setEditeur(null)
    return true
  }

  async function basculerEpingle(note) {
    const nouveau = !note.epingle
    const { error } = await supabase.from('babillard_messages').update({ epingle: nouveau }).eq('id', note.id)
    if (error) return false
    setNotes(prev => prev.map(n => (n.id === note.id ? { ...n, epingle: nouveau } : n)))
    setEditeur(null)
    return true
  }

  async function archiver(note) {
    const { error } = await supabase.from('babillard_messages').update({ archived: true, epingle: false }).eq('id', note.id)
    if (error) return false
    setNotes(prev => prev.filter(n => n.id !== note.id))
    if (archivesOuvertes) setArchives(prev => [{ ...note, archived: true, epingle: false }, ...prev])
    setEditeur(null)
    return true
  }

  function proprietesEditeur(note) {
    if (!note) {
      return { onEnregistrer: publier, libelleEnregistrer: t('Publier'), sousTitre: t('Nouvelle note d\'équipe') }
    }
    const sienne = note.user_id === userId
    const peutGerer = sienne || estGestion
    const actions = []
    if (estGestion && !note.archived) {
      actions.push(note.epingle
        ? { id: 'epingle', icone: 'ti-pinned-off', label: t('Désépingler'), onClick: () => basculerEpingle(note) }
        : { id: 'epingle', icone: 'ti-pin', label: t('Épingler en haut du babillard'), onClick: () => basculerEpingle(note) })
    }
    if (peutGerer && !note.archived) {
      actions.push({ id: 'archiver', icone: 'ti-archive', label: t('Archiver'), onClick: () => archiver(note) })
    }
    return {
      lectureSeule: !sienne || note.archived,
      sousTitre: pied(note),
      actions,
      peutSupprimer: peutGerer,
      onEnregistrer: valeurs => modifier(note, valeurs),
      onSupprimer: () => supprimer(note),
    }
  }

  const estNouveau = n => !!depuis && n.user_id !== userId && n.created_at > depuis
  const carteDe = (attenuee = false) => n => (
    <CarteNote
      key={n.id}
      note={n}
      carte={carte}
      onOuvrir={note => setEditeur({ note })}
      rendu={rendu}
      epinglee={!!n.epingle}
      attenuee={attenuee}
      auteur={{ id: n.user_id, nom: auteur(n), avatarUrl: n.profiles?.avatar_url }}
      nouveau={!attenuee && estNouveau(n)}
    />
  )
  const liste = (elements, attenuee) => <div className="nt-liste">{elements.map(carteDe(attenuee))}</div>
  const rechercheAffichee = rechercheOuverte || !!recherche || filtreActif !== TOUTES

  const puces = [
    { id: TOUTES, label: t('Toutes'), n: notes.length },
    ...etiquettes.map(e => ({ id: e.nom, label: e.nom, n: e.n, couleur: carte.get(e.nom) })),
    ...(sansEtiquette && etiquettes.length ? [{ id: SANS, label: t('Sans étiquette'), n: sansEtiquette, couleur: PAPIER }] : []),
  ]

  if (loading) return <div className="admin-loading">{t('Chargement...')}</div>

  return (
    <div className="nt-page nt-page--babillard">
      {notes.length > 0 && (
        <div className="nt-entete-liste">
          <h2 className="nt-section-titre">{t('Messages récents')}</h2>
          {!rechercheAffichee && (
            <button type="button" className="nt-lien" onClick={() => setRechercheOuverte(true)}>
              <i className="ti ti-search" aria-hidden="true"></i>
              {t('Rechercher')}
            </button>
          )}
        </div>
      )}

      {notes.length > 0 && rechercheAffichee && (
        <>
          <label className="nt-recherche">
            <i className="ti ti-search" aria-hidden="true"></i>
            <input
              type="search"
              value={recherche}
              onChange={e => setRecherche(e.target.value)}
              placeholder={t('Rechercher dans le babillard')}
              aria-label={t('Rechercher dans le babillard')}
              autoFocus={rechercheOuverte && !recherche}
            />
            <button
              type="button"
              className="nt-recherche-fermer"
              onClick={() => { setRecherche(''); setFiltre(TOUTES); setRechercheOuverte(false) }}
              aria-label={t('Fermer la recherche')}
            >
              <i className="ti ti-x" aria-hidden="true"></i>
            </button>
          </label>

          {puces.length > 1 && (
            <div className="nt-filtres" role="radiogroup" aria-label={t('Filtrer par étiquette')}>
              {puces.map(p => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={filtreActif === p.id}
                  className={`nt-filtre${filtreActif === p.id ? ' actif' : ''}`}
                  onClick={() => setFiltre(p.id)}
                >
                  {p.couleur && <span className="nt-point" style={{ background: p.couleur }} aria-hidden="true"></span>}
                  <span>{p.label}</span>
                  <span className="nt-filtre-compte">{p.n}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {notes.length === 0 ? (
        <div className="nt-vide">
          <i className="ti ti-messages" aria-hidden="true"></i>
          <p className="nt-vide-titre">{t('Aucune note d\'équipe pour l\'instant')}</p>
          <p>{t('Touche « Nouvelle note » pour écrire à ton équipe. Écris @ suivi d\'un nom pour avertir un collègue.')}</p>
        </div>
      ) : visibles.length === 0 ? (
        <p className="nt-aucune">{t('Aucune note ne correspond à ta recherche.')}</p>
      ) : (
        <>
          {epinglees.length > 0 && (
            <section className="nt-section">
              <h2 className="nt-section-titre nt-section-titre--petit"><i className="ti ti-pin" aria-hidden="true"></i>{t('Épinglées')}</h2>
              {liste(epinglees)}
            </section>
          )}
          {autres.length > 0 && (
            <section className="nt-section">
              {epinglees.length > 0 && <h2 className="nt-section-titre nt-section-titre--petit">{t('Récentes')}</h2>}
              {liste(autres)}
            </section>
          )}
        </>
      )}

      {/* Archives */}
      <div className="nt-archives">
        <button
          type="button"
          className="nt-archives-bouton"
          aria-expanded={archivesOuvertes}
          onClick={() => {
            const ouvrir = !archivesOuvertes
            setArchivesOuvertes(ouvrir)
            if (ouvrir) chargerArchives()
          }}
        >
          <i className={`ti ${archivesOuvertes ? 'ti-chevron-up' : 'ti-archive'}`} aria-hidden="true"></i>
          {archivesOuvertes ? t('Masquer les archives') : t('Voir les archives')}
        </button>
      </div>

      {archivesOuvertes && (
        <section className="nt-section">
          <label className="nt-recherche">
            <i className="ti ti-search" aria-hidden="true"></i>
            <input
              type="search"
              value={rechercheArchives}
              onChange={e => setRechercheArchives(e.target.value)}
              placeholder={t('Rechercher dans les archives')}
              aria-label={t('Rechercher dans les archives')}
            />
          </label>
          {chargementArchives ? (
            <p className="nt-aucune">{t('Chargement...')}</p>
          ) : archivesVisibles.length === 0 ? (
            <p className="nt-aucune">{rechercheArchives ? t('Aucune archive pour cette recherche.') : t('Aucune archive.')}</p>
          ) : (
            liste(archivesVisibles, true)
          )}
        </section>
      )}

      <button type="button" className="nt-nouvelle" onClick={() => setEditeur({ note: null })}>
        <i className="ti ti-plus" aria-hidden="true"></i>
        {t('Publier')}
      </button>

      {editeur && (
        <EditeurNote
          key={editeur.note?.id || 'nouvelle'}
          note={editeur.note}
          etiquettes={etiquettes.map(e => e.nom)}
          carte={carte}
          membres={membresMentions}
          rendu={rendu}
          onFermer={() => setEditeur(null)}
          {...proprietesEditeur(editeur.note)}
        />
      )}
    </div>
  )
}
