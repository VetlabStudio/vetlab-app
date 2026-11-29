import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { t } from '../lib/i18n'
import { correspond } from '../lib/recherche'
import { couleursEtiquettes, nomEtiquette, PAPIER } from '../lib/notes'
import EditeurNote from '../components/EditeurNote'
import CarteNote, { GrilleNotes } from '../components/CarteNote'

/* Notes personnelles : recherche, filtres par étiquette (avec compteur),
   grille décalée où chaque note prend la hauteur de son texte, la plus
   récemment modifiée en premier. Cartes crème ; la couleur de
   l'étiquette (lib/notes) est dans le coin plié et dans son nom. */

const TOUTES = '__toutes'
const SANS = '__sans'

export default function Notes({ noteInitiale = null }) {
  const navigate = useNavigate()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState(TOUTES)
  const [editeur, setEditeur] = useState(null) // { note } ; note null = nouvelle

  useEffect(() => {
    let actif = true
    async function chargerNotes() {
      const { data: { user } } = await supabase.auth.getUser()
      const { data } = await supabase
        .from('notes')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
      if (!actif) return
      setNotes(data || [])
      setLoading(false)
      // Adresse /notes/:id : la note s'ouvre directement dans l'éditeur.
      if (noteInitiale) {
        const n = (data || []).find(x => x.id === noteInitiale)
        if (n) setEditeur({ note: n })
      }
    }
    chargerNotes()
    return () => { actif = false }
  }, [noteInitiale])

  const carte = useMemo(() => couleursEtiquettes(notes), [notes])

  // Étiquettes avec leur nombre de notes, les plus utilisées d'abord.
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
  const visibles = notes.filter(n => {
    const nom = nomEtiquette(n)
    if (filtreActif === SANS && nom) return false
    if (filtreActif !== TOUTES && filtreActif !== SANS && nom !== filtreActif) return false
    if (!recherche.trim()) return true
    return correspond(n.titre, recherche) || correspond(n.contenu, recherche) || correspond(nom, recherche)
  })

  function fermerEditeur() {
    setEditeur(null)
    if (noteInitiale) navigate('/notes', { replace: true })
  }

  async function enregistrer(valeurs) {
    const maintenant = new Date().toISOString()
    if (editeur.note) {
      const { data, error } = await supabase.from('notes')
        .update({ ...valeurs, updated_at: maintenant })
        .eq('id', editeur.note.id)
        .select().single()
      if (error) return false
      setNotes(prev => [data, ...prev.filter(n => n.id !== data.id)])
    } else {
      const { data: { user } } = await supabase.auth.getUser()
      const { data, error } = await supabase.from('notes')
        .insert({ user_id: user.id, ...valeurs })
        .select().single()
      if (error) return false
      setNotes(prev => [data, ...prev])
    }
    fermerEditeur()
    return true
  }

  async function supprimer() {
    const { error } = await supabase.from('notes').delete().eq('id', editeur.note.id)
    if (error) return false
    setNotes(prev => prev.filter(n => n.id !== editeur.note.id))
    fermerEditeur()
    return true
  }

  if (loading) return <div className="admin-loading">{t('Chargement...')}</div>

  const puces = [
    { id: TOUTES, label: t('Toutes'), n: notes.length },
    ...etiquettes.map(e => ({ id: e.nom, label: e.nom, n: e.n, couleur: carte.get(e.nom) })),
    ...(sansEtiquette && etiquettes.length ? [{ id: SANS, label: t('Sans étiquette'), n: sansEtiquette, couleur: PAPIER }] : []),
  ]

  return (
    <div className="nt-page">
      {notes.length > 0 && (
        <>
          <label className="nt-recherche">
            <i className="ti ti-search" aria-hidden="true"></i>
            <input
              type="search"
              value={recherche}
              onChange={e => setRecherche(e.target.value)}
              placeholder={t('Rechercher dans tes notes')}
              aria-label={t('Rechercher dans tes notes')}
            />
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
          <i className="ti ti-notes" aria-hidden="true"></i>
          <p className="nt-vide-titre">{t('Aucune note pour l\'instant')}</p>
          <p>{t('Touche « Nouvelle note » pour écrire ta première note.')}</p>
        </div>
      ) : visibles.length === 0 ? (
        <p className="nt-aucune">{t('Aucune note ne correspond à ta recherche.')}</p>
      ) : (
        <GrilleNotes
          notes={visibles}
          rendreCarte={note => <CarteNote key={note.id} note={note} carte={carte} onOuvrir={n => setEditeur({ note: n })} />}
        />
      )}

      <button type="button" className="nt-nouvelle" onClick={() => setEditeur({ note: null })}>
        <i className="ti ti-plus" aria-hidden="true"></i>
        {t('Nouvelle note')}
      </button>

      {editeur && (
        <EditeurNote
          key={editeur.note?.id || 'nouvelle'}
          note={editeur.note}
          etiquettes={etiquettes.map(e => e.nom)}
          carte={carte}
          onFermer={fermerEditeur}
          onEnregistrer={enregistrer}
          onSupprimer={supprimer}
        />
      )}
    </div>
  )
}
