import { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import { useProfil } from '../context/ProfilContext'
import Tiroir from './Tiroir'
import SelecteurEspece from './SelecteurEspece'
import BadgePro from './BadgePro'
import PopupPro from './PopupPro'
import { t, tn, decimal } from '../lib/i18n'
import { lireNombrePositif } from '../lib/nombres'
import { arrondirDose, arrondirMcg } from '../lib/doses'
import { correspond, cleRecherche } from '../lib/recherche'
import {
  CATEGORIES_PROTOCOLE, PROTOCOLES_EXEMPLES, chargerProtocolesCalcul, enregistrerProtocoleCalcul,
  supprimerProtocoleCalcul, versProtocole,
} from '../lib/protocolesCalcul'

/* Mode Protocole du Calcul rapide : un poids, plusieurs médicaments.
   Chaque carte calcule sa dose et son volume, et montre la seringue à
   prendre remplie au bon niveau. La posologie se tape librement ; la
   plage de la fiche sert de repère et l'avertit quand on en sort.
   Les protocoles enregistrés (Pro et Équipe) gardent les médicaments et
   les doses, jamais le poids. */

const UNITES_POSO = { 'mg/kg': 1, 'mcg/kg': 0.001 }
const UNITES_CONC = { 'mg/mL': 1, 'mcg/mL': 0.001 }
const TAILLES_SERINGUE = [1, 3, 5, 10, 20, 30, 60]
const MARGE = 1e-9
const PAR_CATEGORIE = 3
const COULEURS = ['#5E4BB0', '#2F8C7A', '#C98432', '#A84855', '#3D6FB6', '#7A5C2E']

// Nombre net, sans zéros inutiles ni erreurs d'arrondi (0.30000000000000004 → 0.3).
const net = n => String(Number(n.toPrecision(6)))
const affiche = n => decimal(net(n))
const cleUnique = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// « Intramusculaire (IM) » → « IM » ; les voies sans abréviation gardent leur nom.
const abregerVoie = v => v.match(/\(([A-Z]+)\)/)?.[1] || t(v)

const ICONES_ESPECE = { chien: '/icone-chien.svg', chat: '/icone-chat.svg' }
const nomEspece = e => (e === 'chat' ? t('le chat') : t('le chien'))

/* Explication à la première visite du mode, une fois par compte sur cet
   appareil. Elle se rouvre avec « Comment ça marche » dans l'en-tête. */
const CLE_INTRO = 'adjuvet_protocole_intro_vue'
function introVue(id) {
  try { return localStorage.getItem(`${CLE_INTRO}:${id || ''}`) === '1' } catch { return true }
}
function marquerIntroVue(id) {
  try { localStorage.setItem(`${CLE_INTRO}:${id || ''}`, '1') } catch { /* stockage bloqué */ }
}
const sansAbonnement = () => () => {}
const lireEntete = () => document.querySelector('.header')

function PopupIntro({ onFermer }) {
  const points = [
    ['ti-scale', t('Un seul poids'), t('Choisis l\'espèce et entre le poids du patient une fois. Toutes les cartes se calculent avec ce poids.')],
    ['ti-pill', t('Les doses de la fiche'), t('Chaque médicament reprend la posologie et la concentration de sa fiche pour l\'espèce choisie. Tu peux changer la dose : la barre montre la plage recommandée et t\'avertit si tu en sors.')],
    ['ti-vaccine', t('La bonne seringue'), t('Chaque carte donne le volume et la seringue à prendre. Si tout va dans la même seringue, le volume total s\'affiche.')],
    ['ti-clipboard-list', t('Tes protocoles'), t('Enregistre une liste pour la reprendre au prochain patient, ou pour toute la clinique avec le forfait Équipe.')],
    ['ti-shield-check', t('Une espèce par liste'), t('Les doses d\'une liste valent pour une seule espèce. Pour en changer, il faut vider la liste. Le poids n\'est jamais enregistré.')],
  ]
  return createPortal(
    <div className="popup-overlay" onClick={onFermer}>
      <div className="popup-card proto-popup" role="dialog" aria-modal="true" aria-labelledby="proto-popup-titre" onClick={e => e.stopPropagation()}>
        <div className="popup-header">
          <span id="proto-popup-titre">{t('Le mode Protocole')}</span>
          <button type="button" className="popup-close" onClick={onFermer} aria-label={t('Fermer')}>✕</button>
        </div>
        <p className="proto-popup-but">
          {t('Calcule d\'un coup tous les médicaments d\'une même procédure pour un patient : une prémédication, une induction, une analgésie ou une urgence.')}
        </p>
        <ul className="proto-popup-points">
          {points.map(([icone, titre, texte]) => (
            <li key={icone}>
              <span className="proto-popup-icone"><i className={`ti ${icone}`} aria-hidden="true"></i></span>
              <span><b>{titre}{icone === 'ti-clipboard-list' && <BadgePro enLigne />}</b>{texte}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="proto-btn-principal" onClick={onFermer}>{t('Commencer')}</button>
      </div>
    </div>,
    document.body,
  )
}

/* ─── CATALOGUE DES MÉDICAMENTS ────────────────────────────────
   Lu une fois par ouverture de l'app : les médicaments d'Adjuvet et,
   en Pro, les versions personnelles ou de la clinique, qui remplacent
   l'original. Seuls ceux dosés en mg/kg ou en mcg/kg se calculent ici. */
let catalogue = null
let catalogueCle = ''

async function toutLire(requete) {
  let tout = []
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await requete().range(debut, debut + 999)
    if (error) throw error
    tout = tout.concat(data || [])
    if (!data || data.length < 1000) return tout
  }
}

async function chargerCatalogue({ estPro, estEquipe, teamId }) {
  const cle = `${estPro}:${estEquipe}:${teamId}`
  if (catalogue && catalogueCle === cle) return catalogue
  const { data: { user } } = await supabase.auth.getUser()
  const base = await toutLire(() => supabase.from('medicaments').select('*').order('nom', { ascending: true }))
  let versions = []
  if (estPro && user) {
    const requete = estEquipe && teamId
      ? () => supabase.from('medicaments_custom').select('*').eq('equipe_id', teamId)
      : () => supabase.from('medicaments_custom').select('*').eq('user_id', user.id).is('equipe_id', null)
    versions = await toutLire(requete).catch(() => [])
  }
  const remplaces = new Set(versions.map(v => v.medicament_id).filter(Boolean))
  catalogue = [
    ...base.filter(m => !remplaces.has(m.id)).map(m => ({ ...m, _source: 'base' })),
    ...versions.map(v => ({ ...v, _source: v.equipe_id ? 'clinique' : 'personnel' })),
  ]
    .filter(m => m.unite_dose in UNITES_POSO)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  catalogueCle = cle
  return catalogue
}

// Carte d'un médicament du catalogue, pré-remplie avec la dose habituelle de la fiche.
function itemDepuisFiche(m) {
  const voies = (m.voies_admin || []).map(abregerVoie)
  return {
    cle: cleUnique(),
    medicament_id: m._source === 'base' ? m.id : (m.medicament_id || null),
    custom_id: m._source === 'base' ? null : m.id,
    nom: m.nom,
    poso: m.dose_min ? net(m.dose_min) : '',
    unite_dose: m.unite_dose,
    unite_fiche: m.unite_dose,
    dose_min: m.dose_min ?? null,
    dose_max: m.dose_max ?? null,
    concentration: m.concentration ? net(m.concentration) : '',
    unite_concentration: m.unite_concentration in UNITES_CONC ? m.unite_concentration : 'mg/mL',
    voies,
    voie: voies[0] || '',
  }
}

function itemManuel() {
  return {
    cle: cleUnique(), manuel: true, nom: '', poso: '', unite_dose: 'mg/kg', unite_fiche: 'mg/kg',
    dose_min: null, dose_max: null, concentration: '', unite_concentration: 'mg/mL', voies: [], voie: '',
  }
}

/* ─── CALCUL D'UNE CARTE ───────────────────────────────────── */
function calculer(item, poidsKg) {
  const poso = lireNombrePositif(item.poso)
  const conc = lireNombrePositif(item.concentration)
  // Plage de la fiche exprimée dans l'unité choisie.
  const facteur = UNITES_POSO[item.unite_fiche] / UNITES_POSO[item.unite_dose]
  const min = item.dose_min ? item.dose_min * facteur : null
  const max = item.dose_max ? item.dose_max * facteur : null
  const horsPlage = poso !== null && min !== null && max !== null
    && (poso < min * (1 - MARGE) || poso > max * (1 + MARGE))
  const sousLaPlage = horsPlage && poso < min

  if (poso === null || poidsKg === null) return { min, max, horsPlage, sousLaPlage, doseMg: null, volume: null }
  const doseMg = poidsKg * poso * UNITES_POSO[item.unite_dose]
  const volume = conc === null ? null : doseMg / (conc * UNITES_CONC[item.unite_concentration])
  return { min, max, horsPlage, sousLaPlage, doseMg, volume }
}

const texteDose = (doseMg, unite) => (unite === 'mcg/kg'
  ? `${decimal(arrondirMcg(doseMg * 1000))} mcg`
  : `${decimal(arrondirDose(doseMg))} mg`)

const texteVolume = v => decimal(v.toFixed(2))

/* ─── SERINGUE ─────────────────────────────────────────────── */
function Seringue({ volume, taille, couleur }) {
  const x0 = 22
  const x1 = 100
  const plein = x0 + (x1 - x0) * Math.min(volume / taille, 1)
  return (
    <svg className="proto-seringue" viewBox="0 0 124 26" aria-hidden="true">
      <rect x="2" y="9" width="6" height="8" rx="1.5" fill="#C9CCD8" />
      <rect x="8" y="12" width={Math.max(plein - 8, 2)} height="2" fill="#B5B9C9" />
      <rect x={x0} y="5" width={x1 - x0} height="16" rx="3" fill="#fff" stroke="#9AA0B4" strokeWidth="1.2" />
      <rect x={x0 + 1} y="6.2" width={Math.max(plein - x0 - 1, 0)} height="13.6" rx="2" fill={couleur} opacity=".85" />
      <rect x={plein - 2} y="5.5" width="3" height="15" rx="1" fill="#3B3F57" />
      {Array.from({ length: 9 }, (_, i) => {
        const x = x0 + ((x1 - x0) * (i + 1)) / 10
        return <line key={i} x1={x} y1="6" x2={x} y2={i === 4 ? 11 : 9} stroke="#9AA0B4" strokeWidth="0.8" />
      })}
      <rect x="100" y="10" width="6" height="6" rx="1" fill="#9AA0B4" />
      <line x1="106" y1="13" x2="122" y2="13" stroke="#7E8499" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

/* Mélange : une seule seringue, une couleur par médicament, dans l'ordre des cartes. */
function SeringueMelange({ volumes, taille }) {
  const x0 = 22
  const x1 = 100
  const largeurs = volumes.map(v => ((x1 - x0) * v) / taille)
  // Début de chaque segment : la somme des largeurs avant lui.
  const debuts = largeurs.map((_, i) => x0 + 1 + largeurs.slice(0, i).reduce((a, l) => a + l, 0))
  const parts = largeurs.map((l, i) => (
    <rect key={i} x={debuts[i]} y="6.2" width={Math.max(l, 0.8)} height="13.6" fill={COULEURS[i % COULEURS.length]} opacity=".85" />
  ))
  const plein = Math.min(x0 + 1 + largeurs.reduce((a, l) => a + l, 0), x1)
  return (
    <svg className="proto-seringue proto-seringue--melange" viewBox="0 0 124 26" aria-hidden="true">
      <rect x="2" y="9" width="6" height="8" rx="1.5" fill="#C9CCD8" />
      <rect x="8" y="12" width={Math.max(plein - 8, 2)} height="2" fill="#B5B9C9" />
      <rect x={x0} y="5" width={x1 - x0} height="16" rx="3" fill="#fff" stroke="#9AA0B4" strokeWidth="1.2" />
      {parts}
      <rect x={plein - 2} y="5.5" width="3" height="15" rx="1" fill="#3B3F57" />
      <rect x="100" y="10" width="6" height="6" rx="1" fill="#9AA0B4" />
      <line x1="106" y1="13" x2="122" y2="13" stroke="#7E8499" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function TotalMelange({ items, poidsKg }) {
  const volumes = items.map(i => calculer(i, poidsKg).volume)
  if (items.length < 2 || volumes.some(v => v === null)) return null
  const total = volumes.reduce((a, b) => a + b, 0)
  const taille = TAILLES_SERINGUE.find(s => total <= s + MARGE)
  return (
    <div className="proto-total" aria-live="polite">
      <div className="proto-total-texte">
        <span className="proto-total-titre"><i className="ti ti-arrows-join" aria-hidden="true"></i>{t('Dans la même seringue')}</span>
        <span className="proto-total-legende">
          {items.map((i, n) => (
            <span key={i.cle}><span className="proto-pastille" style={{ background: COULEURS[n % COULEURS.length] }}></span>{i.nom || t('Sans nom')}</span>
          ))}
        </span>
      </div>
      <div className="proto-vol">
        {taille && <SeringueMelange volumes={volumes} taille={taille} />}
        <span className="proto-vol-texte"><b>{texteVolume(total)}</b> mL</span>
        <span className="proto-vol-taille">{taille ? t('seringue de {n} mL', { n: taille }) : t('plus de 60 mL')}</span>
      </div>
    </div>
  )
}

/* ─── CARTE D'UN MÉDICAMENT ────────────────────────────────── */
function CarteMedicament({ item, index, espece, poidsKg, onChange, onRetirer, autoFocusNom }) {
  const r = calculer(item, poidsKg)
  const couleur = COULEURS[index % COULEURS.length]
  const poso = lireNombrePositif(item.poso)

  function changerUniteDose() {
    const nouvelle = item.unite_dose === 'mg/kg' ? 'mcg/kg' : 'mg/kg'
    const valeur = lireNombrePositif(item.poso)
    onChange({
      unite_dose: nouvelle,
      poso: valeur === null ? item.poso : net(valeur * UNITES_POSO[item.unite_dose] / UNITES_POSO[nouvelle]),
    })
  }

  function changerUniteConc() {
    const nouvelle = item.unite_concentration === 'mg/mL' ? 'mcg/mL' : 'mg/mL'
    const valeur = lireNombrePositif(item.concentration)
    onChange({
      unite_concentration: nouvelle,
      concentration: valeur === null ? item.concentration : net(valeur * UNITES_CONC[item.unite_concentration] / UNITES_CONC[nouvelle]),
    })
  }

  // Barre de repère : la plage de la fiche, et un peu au-delà pour voir une dose qui en sort.
  const plage = r.min !== null && r.max !== null && r.max > 0
  const fin = plage ? r.max * 1.6 : 0
  const pas = plage ? 10 ** Math.floor(Math.log10(fin / 60)) : 1
  const pct = v => `${Math.min(Math.max(v / fin, 0), 1) * 100}%`

  let attente = null
  if (poso === null) attente = t('entre la posologie')
  else if (poidsKg === null) attente = t('entre le poids')
  else if (lireNombrePositif(item.concentration) === null) attente = t('entre la concentration')
  const taille = r.volume !== null ? TAILLES_SERINGUE.find(s => r.volume <= s + MARGE) : null

  return (
    <div className={`proto-med ${r.horsPlage ? 'proto-med--hors' : ''}`}>
      <div className="proto-med-tete">
        {item.manuel ? (
          <input
            className="proto-med-nom-champ"
            value={item.nom}
            onChange={e => onChange({ nom: e.target.value })}
            placeholder={t('Nom du médicament')}
            aria-label={t('Nom du médicament')}
            autoFocus={autoFocusNom}
          />
        ) : (
          <span className="proto-med-nom">{item.nom}</span>
        )}
        <img className="proto-med-espece" src={ICONES_ESPECE[espece]} alt={t('Dose pour {espece}', { espece: nomEspece(espece) })} title={t('Dose pour {espece}', { espece: nomEspece(espece) })} />
        <button type="button" className="proto-med-retirer" onClick={onRetirer} aria-label={t('Retirer {nom}', { nom: item.nom || t('ce médicament') })}>
          <i className="ti ti-x" aria-hidden="true"></i>
        </button>
      </div>

      <div className="proto-med-conc">
        <label htmlFor={`conc-${item.cle}`}>{t('Concentration')}</label>
        <input
          id={`conc-${item.cle}`}
          type="text"
          inputMode="decimal"
          value={item.concentration}
          onChange={e => onChange({ concentration: e.target.value })}
          placeholder={t('Ex: 10')}
        />
        <button type="button" className="proto-unite" onClick={changerUniteConc} aria-label={t('Changer l\'unité de concentration')}>
          {item.unite_concentration}
        </button>
      </div>

      {item.voies.length > 1 && (
        <div className="proto-voies" role="radiogroup" aria-label={t('Voie d\'administration')}>
          {item.voies.map(v => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={item.voie === v}
              className={`proto-voie ${item.voie === v ? 'actif' : ''}`}
              onClick={() => onChange({ voie: v })}
            >
              {v}
            </button>
          ))}
        </div>
      )}

      <div className="proto-med-corps">
        <div className="proto-med-gauche">
          <span className="proto-poso-label">
            {t('Posologie')}{item.voies.length === 1 ? ` · ${item.voie}` : ''}
          </span>
          <div className={`proto-poso-champ ${r.horsPlage ? 'hors' : ''}`}>
            <input
              type="text"
              inputMode="decimal"
              value={item.poso}
              onChange={e => onChange({ poso: e.target.value })}
              placeholder={t('Ex: 0.2')}
              aria-label={t('Posologie de {nom}', { nom: item.nom || t('ce médicament') })}
            />
            <button type="button" className="proto-unite" onClick={changerUniteDose} aria-label={t('Changer l\'unité de posologie')}>
              {item.unite_dose}
            </button>
          </div>

          {plage && (
            <div className={`proto-plage ${r.horsPlage ? 'hors' : ''}`}>
              <input
                type="range"
                min="0"
                max={fin}
                step={pas}
                value={Math.min(poso ?? 0, fin)}
                onChange={e => onChange({ poso: net(Number(e.target.value)) })}
                style={{ '--debut': pct(r.min), '--fin': pct(r.max) }}
                aria-label={t('Ajuster la posologie dans la plage de la fiche')}
              />
              <div className="proto-plage-bornes" aria-hidden="true">
                <span style={{ left: pct(r.min) }}>{affiche(r.min)}</span>
                <span style={{ left: pct(r.max) }}>{affiche(r.max)}</span>
              </div>
            </div>
          )}

          {r.doseMg !== null && <span className="proto-dose">{texteDose(r.doseMg, item.unite_dose)}</span>}
        </div>

        <div className="proto-vol" aria-live="polite">
          {r.volume !== null ? (
            <>
              {taille && <Seringue volume={r.volume} taille={taille} couleur={couleur} />}
              <span className="proto-vol-texte"><b>{texteVolume(r.volume)}</b> mL</span>
              <span className="proto-vol-taille">
                {taille ? t('seringue de {n} mL', { n: taille }) : t('plus de 60 mL')}
              </span>
            </>
          ) : (
            <>
              <span className="proto-vol-texte proto-vol-texte--vide"><b>?</b> mL</span>
              <span className="proto-vol-taille">{attente}</span>
            </>
          )}
        </div>
      </div>

      {r.horsPlage && (
        <div className="proto-alerte">
          <i className="ti ti-alert-triangle" aria-hidden="true"></i>
          <span>
            {t(r.sousLaPlage
              ? 'Sous la plage de la fiche ({min} à {max} {unite}). À confirmer avec le vétérinaire responsable.'
              : 'Au-dessus de la plage de la fiche ({min} à {max} {unite}). À confirmer avec le vétérinaire responsable.',
            { min: affiche(r.min), max: affiche(r.max), unite: item.unite_dose })}
          </span>
        </div>
      )}
    </div>
  )
}

/* ─── TIROIR : AJOUTER UN MÉDICAMENT ───────────────────────── */
function TiroirAjout({ espece, onChoisir, onManuel, onFermer }) {
  const { estPro, estEquipe, teamId } = useProfil()
  const [liste, setListe] = useState(catalogue)
  const [erreur, setErreur] = useState(false)
  const [recherche, setRecherche] = useState('')

  useEffect(() => {
    let actif = true
    chargerCatalogue({ estPro, estEquipe, teamId })
      .then(c => { if (actif) setListe(c) })
      .catch(() => { if (actif) setErreur(true) })
    return () => { actif = false }
  }, [estPro, estEquipe, teamId])

  const resultats = useMemo(() => {
    if (!liste || !recherche.trim()) return []
    return liste
      .filter(m => (!m.especes?.length || m.especes.includes(espece)) && correspond(m.nom, recherche))
      .slice(0, 30)
  }, [liste, recherche, espece])

  const especeTexte = nomEspece(espece)

  return (
    <Tiroir titre={t('Ajouter un médicament pour {espece}', { espece: nomEspece(espece) })} onFermer={onFermer} className="proto-tiroir">
      <div className="proto-recherche">
        <i className="ti ti-search" aria-hidden="true"></i>
        <input
          type="search"
          value={recherche}
          onChange={e => setRecherche(e.target.value)}
          placeholder={t('Rechercher un médicament')}
          aria-label={t('Rechercher un médicament')}
          autoFocus
        />
      </div>

      {erreur && <p className="proto-tiroir-info">{t('Les médicaments n\'ont pas pu être chargés. Tu peux en entrer un à la main.')}</p>}
      {!erreur && !liste && <p className="proto-tiroir-info">{t('Chargement...')}</p>}
      {!erreur && liste && !recherche.trim() && (
        <p className="proto-tiroir-info">{t('Tape le nom d\'un médicament. La posologie pour {espece} et la concentration viennent de la fiche.', { espece: especeTexte })}</p>
      )}

      {resultats.length > 0 && (
        <div className="proto-res-liste">
          <p className="proto-groupe">{t('Pour {espece}', { espece: especeTexte })}</p>
          {resultats.map(m => {
            const plageTexte = m.dose_min
              ? (m.dose_max ? `${affiche(m.dose_min)} ${t('à')} ${affiche(m.dose_max)}` : affiche(m.dose_min)) + ` ${m.unite_dose}`
              : null
            const sous = [
              plageTexte,
              (m.voies_admin || []).map(abregerVoie).join(', '),
              m.concentration ? `${affiche(m.concentration)} ${m.unite_concentration || 'mg/mL'}` : null,
            ].filter(Boolean).join(' · ')
            return (
              <button key={`${m._source}-${m.id}`} type="button" className="proto-res" onClick={() => onChoisir(m)}>
                <span className="proto-res-icone"><i className="ti ti-pill" aria-hidden="true"></i></span>
                <span className="proto-res-texte">
                  <b>
                    {m.nom}
                    {m._source === 'clinique' && <span className="proto-badge">{t('Clinique')}</span>}
                    {m._source === 'personnel' && <span className="proto-badge">{t('Personnel')}</span>}
                  </b>
                  {sous && <span>{sous}</span>}
                </span>
              </button>
            )
          })}
        </div>
      )}
      {recherche.trim() && liste && resultats.length === 0 && (
        <p className="proto-tiroir-info">{t('Aucun médicament trouvé pour {espece}.', { espece: especeTexte })}</p>
      )}

      <button type="button" className="proto-res proto-res--manuel" onClick={onManuel}>
        <span className="proto-res-icone"><i className="ti ti-pencil" aria-hidden="true"></i></span>
        <span className="proto-res-texte">
          <b>{t('Entrer à la main')}</b>
          <span>{t('Posologie et concentration libres')}</span>
        </span>
      </button>
    </Tiroir>
  )
}

/* ─── TIROIR : PROTOCOLES ENREGISTRÉS ──────────────────────── */
function TiroirProtocoles({ protocoles, espece, estEquipe, onChoisir, onFermer }) {
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState('tous')
  const [ouvertes, setOuvertes] = useState(() => new Set())

  const visibles = protocoles.filter(p => p.espece === espece
    && (filtre === 'tous' || (filtre === 'clinique' ? p.clinique : !p.clinique && !p.exemple))
    && (!recherche.trim() || correspond(p.nom, recherche) || (p.medicaments || []).some(m => correspond(m.nom || '', recherche))))
  const especeTexte = nomEspece(espece)

  return (
    <Tiroir titre={t('Protocoles pour {espece}', { espece: especeTexte })} onFermer={onFermer} className="proto-tiroir">
      <div className="proto-recherche">
        <i className="ti ti-search" aria-hidden="true"></i>
        <input
          type="search"
          value={recherche}
          onChange={e => setRecherche(e.target.value)}
          placeholder={t('Rechercher un protocole')}
          aria-label={t('Rechercher un protocole')}
        />
      </div>

      {estEquipe && (
        <div className="proto-puces" role="radiogroup" aria-label={t('Afficher')}>
          {[['tous', t('Tous')], ['clinique', t('Clinique')], ['miens', t('Les miens')]].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={filtre === id}
              className={`proto-puce ${filtre === id ? 'actif' : ''}`} onClick={() => setFiltre(id)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {visibles.length === 0 && (
        <p className="proto-tiroir-info">
          {recherche.trim() ? t('Aucun protocole trouvé.') : t('Aucun protocole pour {espece}.', { espece: especeTexte })}
        </p>
      )}

      <div className="proto-res-liste">
        {CATEGORIES_PROTOCOLE.map(cat => {
          const groupe = visibles.filter(p => (p.categorie || 'autre') === cat.id)
          if (!groupe.length) return null
          const tout = recherche.trim() || ouvertes.has(cat.id)
          const montres = tout ? groupe : groupe.slice(0, PAR_CATEGORIE)
          return (
            <div key={cat.id} className="proto-cat">
              <p className="proto-groupe">{cat.label} <span>{groupe.length}</span></p>
              {montres.map(p => (
                <button key={p.id} type="button" className="proto-ligne" onClick={() => onChoisir(p)}>
                  <span className="proto-ligne-texte">
                    <span className="proto-ligne-nom">
                      {p.nom}
                      {p.clinique && estEquipe && <i className="ti ti-users proto-ligne-clinique" aria-label={t('Protocole de la clinique')}></i>}
                      {p.exemple && <span className="proto-badge">{t('Exemple')}</span>}
                    </span>
                    <span className="proto-ligne-meds">{(p.medicaments || []).map(m => m.nom).join(', ')}</span>
                  </span>
                  <i className="ti ti-chevron-right" aria-hidden="true"></i>
                </button>
              ))}
              {montres.length < groupe.length && (
                <button type="button" className="proto-voir-plus" onClick={() => setOuvertes(s => new Set(s).add(cat.id))}>
                  {tn(groupe.length - montres.length, 'Voir {n} autre', 'Voir {n} autres')}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </Tiroir>
  )
}

/* ─── TIROIR : ENREGISTRER ─────────────────────────────────── */
function TiroirEnregistrer({ items, espece, courant, copie, melangeInitial, peutPublier, onEnregistre, onSupprimer, onFermer }) {
  const { teamId } = useProfil()
  const modification = courant && !copie
  const [nom, setNom] = useState(modification ? courant.nom : (copie && courant ? t('{nom} (copie)', { nom: courant.nom }) : ''))
  const [categorie, setCategorie] = useState(courant?.categorie || 'premedication')
  // Une copie reste personnelle au départ ; un nouveau protocole d'administrateur va à la clinique.
  const [clinique, setClinique] = useState(modification ? courant.clinique : (peutPublier && !copie))
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmer, setConfirmer] = useState(false)
  const [melange, setMelange] = useState(!!melangeInitial)

  async function supprimer() {
    setEnvoi(true)
    setErreur('')
    try {
      await onSupprimer()
    } catch (e) {
      console.error('Protocole non supprimé :', e)
      setErreur(t('Le protocole n\'a pas pu être supprimé. Vérifie ta connexion et réessaie.'))
      setEnvoi(false)
    }
  }

  async function enregistrer() {
    if (!nom.trim() || envoi) return
    setEnvoi(true)
    setErreur('')
    try {
      const ligne = await enregistrerProtocoleCalcul({
        // Renommer ne touche pas aux médicaments enregistrés.
        id: modification ? courant.id : null, nom, categorie, espece, melange: melange && items.length > 1,
        items: modification ? undefined : items, clinique, teamId,
      })
      onEnregistre(ligne)
    } catch (e) {
      console.error('Protocole non enregistré :', e)
      setErreur(t('Le protocole n\'a pas pu être enregistré. Vérifie ta connexion et réessaie.'))
      setEnvoi(false)
    }
  }

  return (
    <Tiroir titre={modification ? t('Modifier le protocole') : t('Enregistrer le protocole')} onFermer={onFermer} className="proto-tiroir">
      {!modification && <div className="proto-resume">
        <b>{tn(items.length, '{n} médicament', '{n} médicaments')}</b>
        {items.map(i => `${i.nom || t('Sans nom')} ${i.poso ? `${decimal(i.poso)} ${i.unite_dose}` : ''}`.trim()).join(' · ')}
      </div>}

      <div className="champ">
        <label htmlFor="proto-nom">{t('Nom')}</label>
        <div className="champ-input">
          <input id="proto-nom" type="text" maxLength={80} value={nom} onChange={e => setNom(e.target.value)}
            placeholder={t('Ex: Prémédication chien en santé')} autoFocus />
        </div>
      </div>

      <div className="champ">
        <label id="proto-cat-label">{t('Catégorie')}</label>
        <div className="proto-puces proto-puces--wrap" role="radiogroup" aria-labelledby="proto-cat-label">
          {CATEGORIES_PROTOCOLE.map(c => (
            <button key={c.id} type="button" role="radio" aria-checked={categorie === c.id}
              className={`proto-puce ${categorie === c.id ? 'actif' : ''}`} onClick={() => setCategorie(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {items.length > 1 && (
        <div className="champ">
          <label id="proto-seringue-label">{t('Administration')}</label>
          <div className="proto-puces" role="radiogroup" aria-labelledby="proto-seringue-label">
            <button type="button" role="radio" aria-checked={!melange} className={`proto-puce ${!melange ? 'actif' : ''}`} onClick={() => setMelange(false)}>
              {t('Seringues séparées')}
            </button>
            <button type="button" role="radio" aria-checked={melange} className={`proto-puce ${melange ? 'actif' : ''}`} onClick={() => setMelange(true)}>
              {t('Même seringue')}
            </button>
          </div>
        </div>
      )}

      {peutPublier && !modification && (
        <div className="champ">
          <label id="proto-visib-label">{t('Visible par')}</label>
          <div className="proto-visib" role="radiogroup" aria-labelledby="proto-visib-label">
            <button type="button" role="radio" aria-checked={!clinique} className={`proto-visib-opt ${!clinique ? 'actif' : ''}`} onClick={() => setClinique(false)}>
              <i className="ti ti-user" aria-hidden="true"></i>{t('Moi seulement')}
            </button>
            <button type="button" role="radio" aria-checked={clinique} className={`proto-visib-opt ${clinique ? 'actif' : ''}`} onClick={() => setClinique(true)}>
              <i className="ti ti-users" aria-hidden="true"></i>{t('Toute la clinique')}
            </button>
          </div>
          {clinique && <p className="proto-aide">{t('Tes collègues pourront l\'utiliser. Seuls les administrateurs peuvent le modifier.')}</p>}
        </div>
      )}

      {!modification && (
        <p className="proto-aide proto-aide--poids">
          <i className="ti ti-scale" aria-hidden="true"></i>
          {t('Le poids du patient n\'est jamais enregistré.')}
        </p>
      )}

      {erreur && <p className="fluido-erreur">{erreur}</p>}

      <button type="button" className="proto-btn-principal" onClick={enregistrer} disabled={!nom.trim() || envoi}>
        {envoi ? t('Enregistrement...') : t('Enregistrer')}
      </button>

      {modification && !confirmer && (
        <button type="button" className="proto-action proto-action--danger proto-supprimer" onClick={() => setConfirmer(true)}>
          <i className="ti ti-trash" aria-hidden="true"></i>{t('Supprimer le protocole')}
        </button>
      )}
      {modification && confirmer && (
        <div className="proto-confirmer" role="alertdialog" aria-label={t('Supprimer le protocole')}>
          <p>{courant.clinique
            ? t('Supprimer « {nom} » pour toute la clinique ?', { nom: courant.nom })
            : t('Supprimer « {nom} » ?', { nom: courant.nom })}</p>
          <div>
            <button type="button" className="proto-action" onClick={() => setConfirmer(false)}>{t('Annuler')}</button>
            <button type="button" className="proto-btn-danger" onClick={supprimer} disabled={envoi}>{t('Supprimer')}</button>
          </div>
        </div>
      )}
    </Tiroir>
  )
}

/* ─── MODE PROTOCOLE ───────────────────────────────────────── */
export default function CalculProtocole({ poidsKg, espece, onEspece, champPoids }) {
  const profil = useProfil()
  const { estPro, estEquipe, teamId, roleEquipe } = profil
  const estAdmin = roleEquipe === 'admin' || roleEquipe === 'proprietaire'
  const peutPublier = !!(estEquipe && teamId && estAdmin)

  const [items, setItems] = useState([])
  const [melange, setMelange] = useState(false)
  const [nouvelleCle, setNouvelleCle] = useState(null)
  const [tiroir, setTiroir] = useState(null) // 'ajout' | 'protocoles' | 'enregistrer' | 'copie' | 'renommer'
  const [protocoles, setProtocoles] = useState(null)
  const [courant, setCourant] = useState(null)
  const [reference, setReference] = useState('')
  const [showProMsg, setShowProMsg] = useState(false)
  const [copie, setCopie] = useState(false)
  const [message, setMessage] = useState('')
  const [changerEspece, setChangerEspece] = useState(false)
  const [intro, setIntro] = useState(() => !introVue(profil.profil?.id))
  const entete = useSyncExternalStore(sansAbonnement, lireEntete, () => null)
  const minuterieMessage = useRef(null)

  function fermerIntro() {
    marquerIntroVue(profil.profil?.id)
    setIntro(false)
  }

  // Changer d'espèce vide la liste : les doses ne valent que pour l'espèce choisie.
  function viderEtChanger() {
    setItems([])
    setMelange(false)
    setCourant(null)
    setReference('')
    setChangerEspece(false)
  }

  // Les protocoles se lisent dès l'ouverture : le bouton affiche leur nombre.
  useEffect(() => {
    if (!estPro) return
    let actif = true
    chargerProtocolesCalcul({ estEquipe, teamId })
      .then(liste => { if (actif) setProtocoles(liste) })
      .catch(e => { console.warn('Protocoles non chargés :', e?.message); if (actif) setProtocoles([]) })
    return () => { actif = false }
  }, [estPro, estEquipe, teamId])

  useEffect(() => () => clearTimeout(minuterieMessage.current), [])

  function annoncer(texte) {
    setMessage(texte)
    clearTimeout(minuterieMessage.current)
    minuterieMessage.current = setTimeout(() => setMessage(''), 2500)
  }

  const modifie = courant && JSON.stringify(versProtocole(items)) !== reference
  const peutModifierCourant = courant && !courant.exemple && (courant.clinique ? peutPublier : true)
  // Les exemples d'Adjuvet d'abord, puis ceux de la personne et de sa clinique.
  const tous = [...PROTOCOLES_EXEMPLES, ...(protocoles || [])]
  const nbPourEspece = tous.filter(p => p.espece === espece).length

  function majItem(cle, changements) {
    setItems(liste => liste.map(i => (i.cle === cle ? { ...i, ...changements } : i)))
  }

  function ajouter(item) {
    setItems(liste => [...liste, item])
    setNouvelleCle(item.manuel ? item.cle : null)
    setTiroir(null)
  }

  async function ouvrirProtocole(p) {
    let medicaments = p.medicaments || []
    if (p.exemple) {
      // L'exemple prend la plage, les voies et la concentration de la fiche du même nom.
      const liste = await chargerCatalogue({ estPro, estEquipe, teamId }).catch(() => [])
      medicaments = medicaments.map(m => {
        const fiche = liste.find(f => cleRecherche(f.nom) === cleRecherche(m.nom)
          && (!f.especes?.length || f.especes.includes(p.espece)) && f.unite_dose === m.unite_fiche)
        if (!fiche) return m
        const base = itemDepuisFiche(fiche)
        return { ...base, poso: m.poso, unite_dose: m.unite_dose, voie: base.voies.includes(m.voie) ? m.voie : base.voie, concentration: base.concentration || m.concentration }
      })
    }
    const liste = medicaments.map(m => ({
      voies: [], voie: '', unite_dose: 'mg/kg', unite_fiche: m.unite_dose || 'mg/kg', unite_concentration: 'mg/mL',
      dose_min: null, dose_max: null, concentration: '', poso: '',
      ...m,
      manuel: !p.exemple && !m.medicament_id && !m.custom_id,
      cle: cleUnique(),
    }))
    setItems(liste)
    setMelange(!!p.melange)
    setNouvelleCle(null)
    setCourant(p)
    setReference(JSON.stringify(versProtocole(liste)))
    if (p.espece && p.espece !== espece) onEspece(p.espece)
    setTiroir(null)
  }

  function fermerProtocole() {
    setCourant(null)
    setReference('')
  }

  function apresEnregistrement(ligne) {
    setProtocoles(liste => [...(liste || []).filter(p => p.id !== ligne.id), ligne].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')))
    setCourant(ligne)
    setMelange(!!ligne.melange)
    setReference(JSON.stringify(versProtocole(ligne.medicaments || [])))
    setTiroir(null)
    annoncer(t('Protocole enregistré'))
  }

  async function mettreAJour() {
    try {
      const ligne = await enregistrerProtocoleCalcul({ ...courant, id: courant.id, espece, melange, items })
      apresEnregistrement(ligne)
    } catch (e) {
      console.error('Protocole non mis à jour :', e)
      annoncer(t('La mise à jour a échoué. Vérifie ta connexion.'))
    }
  }

  // Les médicaments restent à l'écran : seul le protocole enregistré disparaît.
  async function supprimer() {
    await supprimerProtocoleCalcul(courant.id)
    setProtocoles(liste => (liste || []).filter(p => p.id !== courant.id))
    fermerProtocole()
    setTiroir(null)
    annoncer(t('Protocole supprimé'))
  }

  async function copierPourDossier() {
    const lignes = [
      `${espece === 'chat' ? t('Chat') : t('Chien')}${poidsKg !== null ? `, ${decimal(net(poidsKg))} kg` : ''}${courant ? ` · ${courant.nom}` : ''}`,
    ]
    for (const item of items) {
      const r = calculer(item, poidsKg)
      let ligne = `${item.nom || t('Sans nom')}${item.poso ? ` ${decimal(item.poso)} ${item.unite_dose}` : ''}${item.voie ? ` ${item.voie}` : ''}`
      if (r.doseMg !== null) ligne += ` : ${texteDose(r.doseMg, item.unite_dose)}`
      if (r.volume !== null) ligne += ` = ${texteVolume(r.volume)} mL (${decimal(item.concentration)} ${item.unite_concentration})`
      lignes.push(ligne)
    }
    try {
      await navigator.clipboard.writeText(lignes.join('\n'))
      setCopie(true)
      setTimeout(() => setCopie(false), 2000)
    } catch {
      annoncer(t('La copie n\'est pas disponible sur cet appareil.'))
    }
  }

  function ouvrirTiroirPro(nom) {
    if (!estPro) { setShowProMsg(true); return }
    setTiroir(nom)
  }

  return (
    <div className="proto">
      {entete && createPortal(
        <button type="button" className="fluido-reset" onClick={() => setIntro(true)}>
          <i className="ti ti-help-circle" aria-hidden="true"></i>
          {t('Comment ça marche')}
        </button>,
        entete,
      )}
      {intro && <PopupIntro onFermer={fermerIntro} />}

      {champPoids}

      {/* Dès le premier médicament, l'espèce est fixée : les doses ne valent que pour elle. */}
      {items.length === 0 && !courant ? (
        <SelecteurEspece valeur={espece} onChange={onEspece} />
      ) : (
        <div className="proto-espece">
          <img src={ICONES_ESPECE[espece]} alt="" />
          <span className="proto-espece-texte">
            <b>{espece === 'chat' ? t('Chat') : t('Chien')}</b>
            <span>{t('Toutes les doses sont pour {espece}.', { espece: nomEspece(espece) })}</span>
          </span>
          {!changerEspece && (
            <button type="button" className="proto-action" onClick={() => setChangerEspece(true)}>{t('Changer')}</button>
          )}
        </div>
      )}
      {changerEspece && (
        <div className="proto-confirmer" role="alertdialog" aria-label={t('Changer d\'espèce')}>
          <p>{t('Changer d\'espèce vide la liste de médicaments, parce que leurs doses sont pour {espece}.', { espece: nomEspece(espece) })}</p>
          <div>
            <button type="button" className="proto-action" onClick={() => setChangerEspece(false)}>{t('Annuler')}</button>
            <button type="button" className="proto-btn-danger" onClick={viderEtChanger}>{t('Vider la liste')}</button>
          </div>
        </div>
      )}

      {courant ? (
        <div className="proto-courant">
          <span className="proto-courant-icone"><i className="ti ti-clipboard-list" aria-hidden="true"></i></span>
          <span className="proto-courant-texte">
            <b>{courant.nom}</b>
            <span>
              {CATEGORIES_PROTOCOLE.find(c => c.id === courant.categorie)?.label || t('Autre')}
              {courant.exemple ? ` · ${t('Exemple Adjuvet')}` : ''}
              {courant.clinique && estEquipe ? ` · ${t('Clinique')}` : ''}
              {modifie ? ` · ${t('modifié')}` : ''}
            </span>
          </span>
          {peutModifierCourant && (
            <button type="button" className="proto-courant-fermer" onClick={() => setTiroir('renommer')} aria-label={t('Modifier le protocole')}>
              <i className="ti ti-pencil" aria-hidden="true"></i>
            </button>
          )}
          <button type="button" className="proto-courant-fermer" onClick={fermerProtocole} aria-label={t('Fermer le protocole')}>
            <i className="ti ti-x" aria-hidden="true"></i>
          </button>
        </div>
      ) : (
        <button type="button" className="proto-partir" onClick={() => setTiroir('protocoles')}>
          <span className="proto-partir-icone"><i className="ti ti-clipboard-list" aria-hidden="true"></i></span>
          <span className="proto-partir-texte">
            <b>{t('Partir d\'un protocole')}</b>
            <span>
              {nbPourEspece
                ? tn(nbPourEspece, '{n} protocole pour {espece}', '{n} protocoles pour {espece}', { espece: espece === 'chat' ? t('le chat') : t('le chien') })
                : t('Aucun encore : enregistre ta première liste')}
            </span>
          </span>
          <i className="ti ti-chevron-right" aria-hidden="true"></i>
        </button>
      )}

      {courant?.note && <p className="proto-note">{courant.note}</p>}

      {items.length > 0 && (
        <div className="proto-liste">
          {items.map((item, i) => (
            <CarteMedicament
              key={item.cle}
              item={item}
              index={i}
              espece={espece}
              poidsKg={poidsKg}
              onChange={c => majItem(item.cle, c)}
              onRetirer={() => setItems(liste => liste.filter(x => x.cle !== item.cle))}
              autoFocusNom={item.cle === nouvelleCle}
            />
          ))}
        </div>
      )}

      {melange && <TotalMelange items={items} poidsKg={poidsKg} />}

      <button type="button" className="proto-ajouter" onClick={() => setTiroir('ajout')}>
        <i className="ti ti-plus" aria-hidden="true"></i>{t('Ajouter un médicament')}
      </button>

      {items.length > 0 && (
        <div className="proto-actions">
          {courant && modifie && peutModifierCourant && (
            <button type="button" className="proto-action" onClick={mettreAJour}>
              <i className="ti ti-device-floppy" aria-hidden="true"></i>{t('Mettre à jour le protocole')}
            </button>
          )}
          {!courant && (
            <button type="button" className="proto-action" onClick={() => ouvrirTiroirPro('enregistrer')}>
              <i className="ti ti-device-floppy" aria-hidden="true"></i>{t('Enregistrer')}<BadgePro enLigne />
            </button>
          )}
          {courant && (
            <button type="button" className="proto-action" onClick={() => ouvrirTiroirPro('copie')}>
              <i className="ti ti-copy-plus" aria-hidden="true"></i>{t('Enregistrer une copie')}<BadgePro enLigne />
            </button>
          )}
          <button type="button" className="proto-action" onClick={copierPourDossier}>
            <i className={`ti ${copie ? 'ti-check' : 'ti-copy'}`} aria-hidden="true"></i>
            {copie ? t('Copié') : t('Copier pour le dossier')}
          </button>
        </div>
      )}

      {message && <p className="proto-message" role="status">{message}</p>}

      {tiroir === 'ajout' && (
        <TiroirAjout
          espece={espece}
          onChoisir={m => ajouter(itemDepuisFiche(m))}
          onManuel={() => ajouter(itemManuel())}
          onFermer={() => setTiroir(null)}
        />
      )}
      {tiroir === 'protocoles' && (
        <TiroirProtocoles
          protocoles={tous}
          espece={espece}
          estEquipe={estEquipe}
          onChoisir={ouvrirProtocole}
          onFermer={() => setTiroir(null)}
        />
      )}
      {(tiroir === 'enregistrer' || tiroir === 'copie' || tiroir === 'renommer') && (
        <TiroirEnregistrer
          items={items}
          espece={espece}
          courant={tiroir === 'enregistrer' ? null : courant}
          copie={tiroir === 'copie'}
          melangeInitial={melange}
          peutPublier={peutPublier}
          onEnregistre={apresEnregistrement}
          onSupprimer={supprimer}
          onFermer={() => setTiroir(null)}
        />
      )}
      {showProMsg && <PopupPro onClose={() => setShowProMsg(false)} />}
    </div>
  )
}
