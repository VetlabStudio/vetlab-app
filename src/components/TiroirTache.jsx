import { useRef, useState } from 'react'
import { t, locale } from '../lib/i18n'
import { cleRecherche } from '../lib/recherche'
import Tiroir from './Tiroir'
import PastilleMembre from './PastilleMembre'

/* Tiroir pour créer ou modifier une tâche de l'équipe.
   - Titre en grand ; la description s'ouvre au besoin.
   - « Assigner à » : soi d'abord, puis les collègues, ou toute l'équipe.
   - Échéance : Aujourd'hui, Demain, Cette semaine (le vendredi), une date
     choisie, ou Aucune (par défaut, pour qu'une tâche ne tombe pas « en
     retard » sans qu'on l'ait voulu). La date réelle s'affiche dessous.
   - Modification : statut et suppression avec confirmation.
   tache : la tâche, ou null pour une nouvelle ; membres : [{ user_id, role, profiles }].
   frequences : Map user_id → nombre de tâches que tu lui as assignées.
   La rangée tient sur un téléphone (6 pastilles) : Moi, jusqu'à 4 collègues
   et Équipe. Au-delà, Moi, les 3 collègues à qui tu assignes le plus
   souvent, Équipe et « +N », qui ouvre la liste complète avec recherche. */

const MAX_PETITE = 4
const MAX_RANGEE = 3

const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function datesRapides() {
  const auj = new Date()
  auj.setHours(12, 0, 0, 0)
  const demain = new Date(auj); demain.setDate(auj.getDate() + 1)
  // Cette semaine (de dimanche à samedi) : le vendredi ; le samedi, le jour même.
  const semaine = new Date(auj)
  const jour = auj.getDay() // 0 dimanche … 6 samedi
  semaine.setDate(auj.getDate() + (jour <= 5 ? 5 - jour : 0))
  return { aujourdhui: isoLocal(auj), demain: isoLocal(demain), semaine: isoLocal(semaine) }
}

// Prénom et initiale du nom : « Marie T. »
function nomCourt(nom) {
  const mots = (nom || '').trim().split(/\s+/).filter(Boolean)
  if (mots.length < 2) return mots[0] || t('Membre')
  return `${mots[0]} ${mots[mots.length - 1][0]}.`
}

const STATUTS = [
  { id: 'todo', label: 'À faire' },
  { id: 'en_cours', label: 'En cours' },
  { id: 'termine', label: 'Faite' },
]

function libelleRole(role) {
  if (role === 'proprietaire') return t('Propriétaire')
  if (role === 'admin') return t('Admin')
  return t('Membre')
}

export default function TiroirTache({ tache, membres, userId, frequences = new Map(), onFermer, onEnregistrer, onSupprimer }) {
  const [titre, setTitre] = useState(tache?.titre || '')
  const [description, setDescription] = useState(tache?.description || '')
  const [descriptionOuverte, setDescriptionOuverte] = useState(!!tache?.description)
  const [assignee, setAssignee] = useState(tache ? (tache.assignee_id || '') : userId)
  const [date, setDate] = useState(tache?.date_echeance ? tache.date_echeance.slice(0, 10) : '')
  const [statut, setStatut] = useState(tache?.statut || 'todo')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmer, setConfirmer] = useState(false)
  const [listeOuverte, setListeOuverte] = useState(false)
  const [recherche, setRecherche] = useState('')
  const champDate = useRef(null)
  const rapides = datesRapides()

  const choixDate = !date ? 'aucune'
    : date === rapides.aujourdhui ? 'aujourdhui'
      : date === rapides.demain ? 'demain'
        : date === rapides.semaine ? 'semaine'
          : 'date'
  const dateLisible = date
    ? new Date(date + 'T12:00:00').toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
    : ''

  // Moi d'abord, puis les collègues : tous s'ils tiennent sur une ligne,
  // sinon les plus souvent assignés (et la personne choisie, si elle n'y est pas).
  const moi = membres.find(m => m.user_id === userId)
  const parNom = (a, b) => String(a.profiles?.nom).localeCompare(String(b.profiles?.nom))
  const autres = membres.filter(m => m.user_id !== userId).sort(parNom)
  const grandeEquipe = autres.length > MAX_PETITE
  let rangee = autres
  if (grandeEquipe) {
    rangee = [...autres]
      .sort((a, b) => (frequences.get(b.user_id) || 0) - (frequences.get(a.user_id) || 0) || parNom(a, b))
      .slice(0, MAX_RANGEE)
    const choisi = autres.find(m => m.user_id === assignee)
    if (choisi && !rangee.includes(choisi)) rangee = [...rangee.slice(0, MAX_RANGEE - 1), choisi]
  }
  const personnes = [...(moi ? [moi] : []), ...rangee]
  const restants = autres.length - rangee.length
  const trouves = membres
    .filter(m => !recherche.trim() || cleRecherche(m.profiles?.nom).includes(cleRecherche(recherche)))
    .sort((a, b) => (a.user_id === userId ? -1 : b.user_id === userId ? 1 : parNom(a, b)))
  const assigneAutre = assignee && assignee !== userId && assignee !== (tache?.assignee_id || '')
  const nomAssigne = assignee ? nomCourt(membres.find(m => m.user_id === assignee)?.profiles?.nom) : ''

  function ouvrirCalendrier() {
    const el = champDate.current
    if (!el) return
    try { el.showPicker() } catch { el.focus(); el.click() }
  }

  async function enregistrer() {
    if (!titre.trim() || enCours) return
    setEnCours(true)
    setErreur('')
    const ok = await onEnregistrer({
      titre: titre.trim(),
      description: description.trim() || null,
      assignee_id: assignee || null,
      date_echeance: date || null,
      statut,
    })
    setEnCours(false)
    if (!ok) setErreur(t('La tâche n\'a pas pu être enregistrée. Vérifie ta connexion et réessaie.'))
  }

  async function supprimer() {
    setEnCours(true)
    const ok = await onSupprimer()
    setEnCours(false)
    if (!ok) { setConfirmer(false); setErreur(t('La tâche n\'a pas pu être supprimée.')) }
  }

  const puceDate = (id, label) => (
    <button
      key={id}
      type="button"
      className={`tt-puce${choixDate === id ? ' actif' : ''}`}
      aria-pressed={choixDate === id}
      onClick={() => setDate(id === 'aucune' ? '' : rapides[id])}
    >
      {label}
    </button>
  )

  if (listeOuverte) {
    const choisir = id => { setAssignee(id); setListeOuverte(false); setRecherche('') }
    return (
      <Tiroir titre={t('Assigner à')} onFermer={() => { setListeOuverte(false); setRecherche('') }} className="tt-tiroir">
        <label className="nt-recherche">
          <i className="ti ti-search" aria-hidden="true"></i>
          <input
            type="search"
            value={recherche}
            onChange={e => setRecherche(e.target.value)}
            placeholder={t('Rechercher un membre')}
            aria-label={t('Rechercher un membre')}
            autoFocus
          />
        </label>
        <ul className="eq-liste-membres tt-liste">
          {!recherche.trim() && (
            <li>
              <button type="button" className={`tt-ligne${!assignee ? ' actif' : ''}`} onClick={() => choisir('')}>
                <span className="tt-equipe"><i className="ti ti-users" aria-hidden="true"></i></span>
                <span className="eq-liste-nom">{t('Toute l\'équipe')}</span>
                {!assignee && <i className="ti ti-check" aria-hidden="true"></i>}
              </button>
            </li>
          )}
          {trouves.map(m => (
            <li key={m.user_id}>
              <button type="button" className={`tt-ligne${assignee === m.user_id ? ' actif' : ''}`} onClick={() => choisir(m.user_id)}>
                <PastilleMembre userId={m.user_id} nom={m.profiles?.nom} avatarUrl={m.profiles?.avatar_url} taille={36} />
                <span className="eq-liste-nom">{m.user_id === userId ? t('Moi') : (m.profiles?.nom || t('Membre'))}</span>
                <span className="eq-role">{libelleRole(m.role)}</span>
                {assignee === m.user_id && <i className="ti ti-check" aria-hidden="true"></i>}
              </button>
            </li>
          ))}
          {trouves.length === 0 && <li className="tt-vide">{t('Aucun membre ne correspond.')}</li>}
        </ul>
      </Tiroir>
    )
  }

  return (
    <Tiroir titre={tache ? t('Modifier la tâche') : t('Nouvelle tâche')} onFermer={onFermer} className="tt-tiroir">
      <input
        className="tt-titre"
        value={titre}
        onChange={e => setTitre(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); enregistrer() } }}
        placeholder={t('Que faut-il faire ?')}
        aria-label={t('Titre de la tâche')}
        autoFocus={!tache}
      />

      {descriptionOuverte ? (
        <textarea
          className="tt-description"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder={t('Détails, quantités, emplacement...')}
          aria-label={t('Description')}
          rows={2}
          autoFocus={!tache?.description}
        />
      ) : (
        <button type="button" className="nt-lien tt-lien" onClick={() => setDescriptionOuverte(true)}>
          <i className="ti ti-plus" aria-hidden="true"></i>
          {t('Ajouter une description')}
        </button>
      )}

      <div className="tt-groupe">
        <span className="tt-libelle" id="tt-assigner">{t('Assigner à')}</span>
        <div className="tt-personnes" role="radiogroup" aria-labelledby="tt-assigner">
          {personnes.map(m => {
            const choisi = assignee === m.user_id
            return (
              <button
                key={m.user_id}
                type="button"
                role="radio"
                aria-checked={choisi}
                className={`tt-personne${choisi ? ' actif' : ''}`}
                onClick={() => setAssignee(m.user_id)}
              >
                <span className="tt-avatar">
                  <PastilleMembre userId={m.user_id} nom={m.profiles?.nom} avatarUrl={m.profiles?.avatar_url} taille={44} />
                  {choisi && <span className="tt-coche"><i className="ti ti-check" aria-hidden="true"></i></span>}
                </span>
                <span className="tt-nom">{m.user_id === userId ? t('Moi') : nomCourt(m.profiles?.nom)}</span>
              </button>
            )
          })}
          <button
            type="button"
            role="radio"
            aria-checked={!assignee}
            className={`tt-personne${!assignee ? ' actif' : ''}`}
            onClick={() => setAssignee('')}
          >
            <span className="tt-avatar">
              <span className="tt-equipe"><i className="ti ti-users" aria-hidden="true"></i></span>
              {!assignee && <span className="tt-coche"><i className="ti ti-check" aria-hidden="true"></i></span>}
            </span>
            <span className="tt-nom">{t('Équipe')}</span>
          </button>
          {grandeEquipe && (
            <button type="button" className="tt-personne" onClick={() => setListeOuverte(true)} aria-label={t('Voir les {n} autres membres', { n: restants })}>
              <span className="tt-avatar"><span className="tt-equipe tt-plus">+{restants}</span></span>
              <span className="tt-nom">{t('Autres')}</span>
            </button>
          )}
        </div>
        {assigneAutre && (
          <p className="tt-aide"><i className="ti ti-bell" aria-hidden="true"></i>{t('{nom} recevra une notification.', { nom: nomAssigne })}</p>
        )}
      </div>

      <div className="tt-groupe">
        <span className="tt-libelle">{t('Échéance')}</span>
        <div className="tt-puces">
          {puceDate('aujourdhui', t('Aujourd\'hui'))}
          {puceDate('demain', t('Demain'))}
          {puceDate('semaine', t('Cette semaine'))}
          <button
            type="button"
            className={`tt-puce${choixDate === 'date' ? ' actif' : ''}`}
            aria-pressed={choixDate === 'date'}
            onClick={ouvrirCalendrier}
          >
            <i className="ti ti-calendar" aria-hidden="true"></i>
            {choixDate === 'date'
              ? new Date(date + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short' })
              : t('Choisir une date')}
          </button>
          <input
            ref={champDate}
            type="date"
            className="tt-champ-date"
            value={date}
            min={tache ? undefined : rapides.aujourdhui}
            onChange={e => setDate(e.target.value)}
            tabIndex={-1}
            aria-hidden="true"
          />
          {puceDate('aucune', t('Aucune'))}
        </div>
        {date && <p className="tt-aide">{dateLisible.charAt(0).toUpperCase() + dateLisible.slice(1)}</p>}
      </div>

      {tache && (
        <div className="tt-groupe">
          <span className="tt-libelle" id="tt-statut">{t('Statut')}</span>
          <div className="medf-segments" role="radiogroup" aria-labelledby="tt-statut">
            {STATUTS.map(s => (
              <button key={s.id} type="button" role="radio" aria-checked={statut === s.id} className={statut === s.id ? 'actif' : ''} onClick={() => setStatut(s.id)}>
                {t(s.label)}
              </button>
            ))}
          </div>
        </div>
      )}

      {erreur && <p className="form-erreur" role="alert">{erreur}</p>}

      {tache && !confirmer && (
        <button type="button" className="tt-supprimer" onClick={() => setConfirmer(true)}>
          <i className="ti ti-trash" aria-hidden="true"></i>
          {t('Supprimer la tâche')}
        </button>
      )}
      {confirmer && (
        <div className="tt-confirmer" role="alert">
          <span>{t('Supprimer cette tâche ?')}</span>
          <button type="button" className="nt-lien" onClick={() => setConfirmer(false)}>{t('Annuler')}</button>
          <button type="button" className="tt-confirmer-oui" onClick={supprimer} disabled={enCours}>{t('Supprimer')}</button>
        </div>
      )}

      <div className="tt-pied">
        <button type="button" className="nt-ed-annuler" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="nt-ed-enregistrer" onClick={enregistrer} disabled={!titre.trim() || enCours}>
          {enCours ? t('Enregistrement...') : tache ? t('Enregistrer') : t('Créer la tâche')}
        </button>
      </div>
    </Tiroir>
  )
}
