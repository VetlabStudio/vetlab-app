import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { NavDirectionContext } from '../context/NavigationContext'
import { ESPECES_CONFIG } from '../data/especes'
import { t, tn } from '../lib/i18n'
import { correspond, cleRecherche } from '../lib/recherche'
import Tiroir from '../components/Tiroir'
import TiroirEspeces from '../components/TiroirEspeces'
import SignalerErreur from '../components/SignalerErreur'
import {
  CATEGORIES_AGENTS, MILIEUX_PLANTES, tousLesToxiques,
  INTOXICATIONS_ANTIDOTES, DEMARCHE_DIAGNOSTIC, TOXIDROMES, NOTE_TOXIDROMES,
  DECONTAMINATION, TESTS_DIAG, TABLE_LABO, CHECKLIST_ANAMNESE, RESSOURCES,
} from '../data/toxicologie'
import { SOURCE_CLINIQUE } from '../data/toxicologieClinique'

/* Toxicologie, organisée par tâche :
   - accueil : « Qu'a-t-il avalé ou touché? » (recherche), le patient
     (espèce), deux portes d'entrée (appeler un centre antipoison, partir
     des signes), puis Parcourir (les 5 catégories) et les protocoles;
   - une catégorie : sa liste, triée par gravité;
   - une fiche : agir d'abord (verdict, que faire maintenant), puis
     reconnaître (signes), puis comprendre (identification, mécanisme repliés).
   L'adresse garde l'état pour que le bouton Retour du téléphone suive :
   ?espece=... (patient, remis à « Toutes les espèces » à chaque visite),
   ?agent=... (catégorie), ?fiche=..., ?vue=... (antidotes, diagnostic,
   décontamination) et ?cible=... (élément à montrer dans une vue). */

const VUES = [
  { id: 'antidotes', label: 'Antidotes', svg: '/icone-tox-antidotes.svg' },
  { id: 'diagnostic', label: 'Partir des signes', svg: '/icone-tox-diagnostic.svg' },
  { id: 'decontamination', label: 'Décontamination', svg: '/icone-tox-decontamination.svg' },
]

const SOUS_ONGLETS_DIAG = [
  { id: 'toxidromes', label: 'Toxidromes' },
  { id: 'labo', label: 'Anomalies de labo' },
  { id: 'checklist', label: 'Questions au propriétaire' },
  { id: 'tests', label: 'Tests' },
  { id: 'demarche', label: 'Démarche' },
]

// Accord des nombres de la liste Parcourir (« 11 mortelles », « 2 mortels »).
const FEMININ = ['plantes']

const MAX_ESPECES_CARTE = 4
const LONG_TEXTE = 260

const nomEspece = id => ESPECES_CONFIG[id]?.label || id

// Le toxique vise particulièrement cette espèce : plus sensible, ou seule touchée.
const propreA = (x, espece) => !!espece && (x.sensibles?.includes(espece) || (x.especes.length === 1 && x.especes[0] === espece))

// Icône maison affichée en masque : elle prend la couleur du texte.
function IconeMasque({ svg, taille = 24 }) {
  const masque = `url(${svg})`
  return (
    <span
      aria-hidden="true"
      className="tox-masque"
      style={{ width: taille, height: taille, WebkitMaskImage: masque, maskImage: masque }}
    ></span>
  )
}

// ─── GRAVITÉ : 5 barres + le mot ─────────────────────────
function Gravite({ niveau, libelle }) {
  return (
    <span className={`tox-gravite tox-niveau-${niveau}`}>
      <span className="tox-barres" aria-hidden="true">
        {[1, 2, 3, 4, 5].map(i => <span key={i} className={i <= niveau ? 'plein' : ''}></span>)}
      </span>
      <span className="tox-gravite-texte">
        {niveau === 5 && <i className="ti ti-skull" aria-hidden="true"></i>}
        {libelle}
      </span>
    </span>
  )
}

// ─── ESPÈCES (cartes) : pastilles, les plus sensibles en premier ──
function trierEspeces(especes = [], sensibles = [], choisie) {
  const rang = e => (e === choisie ? 0 : sensibles.includes(e) ? 1 : 2)
  return [...especes].sort((a, b) => rang(a) - rang(b))
}

function Especes({ especes = [], sensibles = [], choisie, max }) {
  const triees = trierEspeces(especes, sensibles, choisie)
  const visibles = max && triees.length > max ? triees.slice(0, max - 1) : triees
  const reste = triees.length - visibles.length
  return (
    <span className="tox-especes">
      {visibles.map(e => {
        const config = ESPECES_CONFIG[e]
        if (!config) return null
        const sensible = sensibles.includes(e)
        return (
          <span
            key={e}
            className={`tox-espece${sensible ? ' tox-espece--sensible' : ''}${e === choisie ? ' tox-espece--choisie' : ''}`}
            title={sensible ? `${config.label} (${t('plus sensible')})` : config.label}
          >
            <img src={config.icone} alt={config.label} />
          </span>
        )
      })}
      {reste > 0 && <span className="tox-espece tox-espece--plus">+{reste}</span>}
    </span>
  )
}

// ─── VISUEL : photo, ou icône sur fond teinté selon la gravité ──
function Visuel({ toxique, className }) {
  const [erreur, setErreur] = useState(false)
  const cat = CATEGORIES_AGENTS.find(c => c.id === toxique.agent)
  if (toxique.img && toxique.dossier && !erreur) {
    // Produits sur fond blanc : photo entière (contain). Plantes : photo pleine (cover).
    const produit = toxique.agent !== 'plantes'
    return (
      <span className={`${className}${produit ? ` ${className}--produit` : ''} tox-niveau-${toxique.niveau}`}>
        <img src={`/${toxique.dossier}/${toxique.img}`} alt="" onError={() => setErreur(true)} />
      </span>
    )
  }
  return (
    <span className={`${className} ${className}--icone tox-niveau-${toxique.niveau}`}>
      <i className={`ti ${cat?.icone || 'ti-alert-triangle'}`} aria-hidden="true"></i>
    </span>
  )
}

function CarteToxique({ toxique, espece, avecCategorie, onOuvrir }) {
  const cat = CATEGORIES_AGENTS.find(c => c.id === toxique.agent)
  const sous = [toxique.sous, toxique.categorie && t(MILIEUX_PLANTES[toxique.categorie])].filter(Boolean).join(' · ')
  return (
    <button type="button" className="tox-carte" onClick={() => onOuvrir(toxique)}>
      <Visuel toxique={toxique} className="tox-carte-visuel" />
      <span className="tox-carte-corps">
        {avecCategorie && <span className="tox-tag">{t(cat.label)}</span>}
        <span className="tox-carte-nom">{toxique.titre}</span>
        {sous && <span className="tox-carte-sous">{sous}</span>}
        <Gravite niveau={toxique.niveau} libelle={toxique.libelle} />
        <Especes especes={toxique.especes} sensibles={toxique.sensibles} choisie={espece} max={MAX_ESPECES_CARTE} />
      </span>
    </button>
  )
}

// ─── PATIENT : l'espèce choisie, ou toutes ───────────────
function PuceEspece({ espece, onChoisir, onEffacer }) {
  const config = ESPECES_CONFIG[espece]
  return (
    <span className="tox-patient">
      <button type="button" className={`tox-patient-puce${config ? ' actif' : ''}`} onClick={onChoisir}>
        {config ? <img src={config.icone} alt="" /> : <i className="ti ti-paw" aria-hidden="true"></i>}
        {config ? config.label : t('Toutes les espèces')}
        <i className="ti ti-chevron-down" aria-hidden="true"></i>
      </button>
      {config && (
        <button type="button" className="tox-patient-effacer" onClick={onEffacer} aria-label={t('Toutes les espèces')}>
          <i className="ti ti-x" aria-hidden="true"></i>
        </button>
      )}
    </span>
  )
}

function ChampRecherche({ valeur, onChange, placeholder, grand }) {
  return (
    <div className={`tox-recherche${grand ? ' tox-recherche--grand' : ''}`}>
      <i className="ti ti-search" aria-hidden="true"></i>
      <input
        type="search"
        value={valeur}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
      />
      {valeur && (
        <button type="button" onClick={() => onChange('')} aria-label={t('Effacer la recherche')}>
          <i className="ti ti-x" aria-hidden="true"></i>
        </button>
      )}
    </div>
  )
}

// ─── FICHE : sections ─────────────────────────────────────
function SectionFiche({ icone, titre, texte, variante = '' }) {
  const [ouvert, setOuvert] = useState(false)
  if (!texte) return null
  const long = texte.length > LONG_TEXTE
  return (
    <section className={`tox-section ${variante}`}>
      <h3><i className={`ti ${icone}`} aria-hidden="true"></i>{titre}</h3>
      <p className={long && !ouvert ? 'tox-section-court' : ''}>{texte}</p>
      {long && (
        <button type="button" className="tox-lire" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}>
          {ouvert ? t('Réduire') : t('Lire la suite')}
          <i className={`ti ti-chevron-${ouvert ? 'up' : 'down'}`} aria-hidden="true"></i>
        </button>
      )}
    </section>
  )
}

// Repliée par défaut : pour comprendre, pas pour agir.
function Repli({ icone, titre, texte }) {
  const [ouvert, setOuvert] = useState(false)
  if (!texte) return null
  return (
    <section className={`tox-repli${ouvert ? ' ouvert' : ''}`}>
      <button type="button" className="tox-repli-tete" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}>
        <i className={`ti ${icone}`} aria-hidden="true"></i>
        {titre}
        <i className={`ti ti-chevron-${ouvert ? 'up' : 'down'}`} aria-hidden="true"></i>
      </button>
      {ouvert && <p>{texte}</p>}
    </section>
  )
}

// Verdict en haut de la fiche : la gravité, puis ce qu'elle veut dire pour le patient.
function Verdict({ toxique, espece }) {
  const icone = toxique.niveau === 5 ? 'ti-skull' : toxique.niveau >= 3 ? 'ti-alert-triangle' : 'ti-info-circle'
  let detail = ''
  if (espece) {
    const nom = nomEspece(espece)
    if (!toxique.especes.includes(espece)) detail = t('Non répertorié pour : {espece}.', { espece: nom })
    else if (toxique.sensibles?.includes(espece)) detail = t('{espece} : espèce plus sensible.', { espece: nom })
    else if (toxique.especes.length === 1) detail = t('Toxicité propre à : {espece}.', { espece: nom })
    else detail = t('Toxique aussi pour : {espece}.', { espece: nom })
  }
  return (
    <div className={`tox-verdict tox-niveau-${toxique.niveau}`}>
      <i className={`ti ${icone}`} aria-hidden="true"></i>
      <div>
        <span className="tox-barres" aria-hidden="true">
          {[1, 2, 3, 4, 5].map(i => <span key={i} className={i <= toxique.niveau ? 'plein' : ''}></span>)}
        </span>
        <strong>{toxique.libelle}</strong>
        {detail && <span>{detail}</span>}
      </div>
    </div>
  )
}

// Espèces touchées, avec leur nom : les plus sensibles d'abord.
function EspecesTouchees({ toxique, espece }) {
  const sensibles = toxique.sensibles || []
  const triees = trierEspeces(toxique.especes, sensibles, espece).filter(e => ESPECES_CONFIG[e])
  return (
    <section className="tox-touchees">
      <h3>{t('Espèces touchées')}</h3>
      <ul>
        {triees.map(e => (
          <li key={e} className={`${sensibles.includes(e) ? 'sensible' : ''}${e === espece ? ' choisie' : ''}`}>
            <img src={ESPECES_CONFIG[e].icone} alt="" />
            <span>{nomEspece(e)}</span>
            {sensibles.includes(e) && <em>{t('plus sensible')}</em>}
          </li>
        ))}
      </ul>
    </section>
  )
}

// Décision oui / non / avec prudence (faire vomir, charbon activé).
const DECISIONS = {
  oui: { icone: 'ti-circle-check', mot: 'Oui' },
  non: { icone: 'ti-circle-x', mot: 'Non' },
  prudence: { icone: 'ti-alert-circle', mot: 'Avec prudence' },
}

function LigneDecision({ libelle, valeur }) {
  if (!valeur) return null
  const [reponse, precision] = valeur
  const d = DECISIONS[reponse]
  return (
    <p className={`tox-faire-ligne tox-faire-ligne--${reponse}`}>
      <i className={`ti ${d.icone}`} aria-hidden="true"></i>
      <span><strong>{libelle}</strong> : {t(d.mot)}.{precision && <> {precision}</>}</span>
    </p>
  )
}

function SignesDelais({ delais }) {
  return (
    <section className="tox-chrono">
      <h3><i className="ti ti-clock" aria-hidden="true"></i>{t('Signes et délais')}</h3>
      <ol>
        {delais.map(([quand, signes], i) => (
          <li key={i}>
            <strong>{quand}</strong>
            <span>{signes}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

// ─── FICHE PLEIN ÉCRAN ────────────────────────────────────
function Fiche({ toxique, espece, onFermer, onVue, onUrgence }) {
  const [photo, setPhoto] = useState(false)

  useEffect(() => {
    const touche = e => { if (e.key === 'Escape') (photo ? setPhoto(false) : onFermer()) }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [photo, onFermer])

  const plante = toxique.agent === 'plantes'
  const sous = [toxique.sous, toxique.categorie && t(MILIEUX_PLANTES[toxique.categorie])].filter(Boolean).join(' · ')
  const antidote = toxique.antidote && INTOXICATIONS_ANTIDOTES.find(a => a.id === toxique.antidote)
  const premiere = toxique.decon && DECONTAMINATION.find(d => d.id === toxique.decon)
  const c = toxique.clinique
  const aPhoto = !!(toxique.img && toxique.dossier)

  return (
    <div className="tox-fiche" role="dialog" aria-modal="true" aria-label={toxique.titre}>
      <div className="tox-fiche-defile">
        <div className="tox-fiche-haut">
          <Visuel toxique={toxique} className="tox-fiche-visuel" />
          <button type="button" className="tox-rond tox-fiche-fermer" onClick={onFermer} aria-label={t('Fermer')}>
            <i className="ti ti-x" aria-hidden="true"></i>
          </button>
          {aPhoto && (
            <button type="button" className="tox-rond tox-fiche-loupe" onClick={() => setPhoto(true)} aria-label={t('Agrandir la photo')}>
              <i className="ti ti-zoom-in" aria-hidden="true"></i>
            </button>
          )}
        </div>

        <div className="tox-fiche-corps">
          <div className="tox-fiche-tete">
            <h2>{toxique.titre}</h2>
            {sous && <p className="tox-fiche-sous">{sous}</p>}
          </div>

          {/* 1. Agir */}
          <Verdict toxique={toxique} espece={espece} />
          {c?.dose && <SectionFiche icone="ti-scale" titre={t('Dose toxique')} texte={c.dose} />}

          <section className="tox-faire">
            <h3>{t('Que faire maintenant')}</h3>
            {c && <LigneDecision libelle={t('Faire vomir')} valeur={c.vomir} />}
            {c && <LigneDecision libelle={t('Charbon activé')} valeur={c.charbon} />}
            {!c?.vomir && toxique.pasEmese && (
              <p className="tox-faire-ligne tox-faire-ligne--non">
                <i className="ti ti-circle-x" aria-hidden="true"></i>
                <span><strong>{t('Ne pas faire vomir')}</strong> : {toxique.pasEmese}</span>
              </p>
            )}
            {premiere && (
              <p className="tox-faire-ligne">
                <i className="ti ti-droplet" aria-hidden="true"></i>
                <span><strong>{t('Commencer par')}</strong> : {premiere.methode.toLowerCase()}.</span>
              </p>
            )}
            {antidote ? (
              <button type="button" className="tox-faire-ligne tox-faire-ligne--lien" onClick={() => onVue('antidotes', antidote.id)}>
                <i className="ti ti-vaccine" aria-hidden="true"></i>
                <span><strong>{tn(antidote.antidotes.length, 'Antidote', 'Antidotes')}</strong> : {c?.antidote || antidote.antidotes.map(a => a.generique).join(', ')}</span>
                <i className="ti ti-chevron-right" aria-hidden="true"></i>
              </button>
            ) : c?.antidote && (
              <p className="tox-faire-ligne">
                <i className="ti ti-vaccine" aria-hidden="true"></i>
                <span><strong>{t('Antidote')}</strong> : {c.antidote}</span>
              </p>
            )}
            {c?.traitement?.length > 0 && (
              <div className="tox-faire-gestes">
                <strong>{t('Traitement')}</strong>
                <ul>{c.traitement.map((g, i) => <li key={i}>{g}</li>)}</ul>
              </div>
            )}
            {c?.surveiller && (
              <p className="tox-faire-ligne">
                <i className="ti ti-eye" aria-hidden="true"></i>
                <span><strong>{t('Surveiller')}</strong> : {c.surveiller}</span>
              </p>
            )}
            <div className="tox-faire-boutons">
              <button type="button" className="tox-bouton tox-bouton--marine" onClick={() => onVue('decontamination', toxique.decon)}>
                <i className="ti ti-list-check" aria-hidden="true"></i>{t('Décontamination')}
              </button>
              <button type="button" className="tox-bouton tox-bouton--urgence" onClick={onUrgence}>
                <i className="ti ti-phone" aria-hidden="true"></i>{t('Appeler')}
              </button>
            </div>
          </section>

          <SectionFiche icone="ti-info-circle" titre={t('À noter')} texte={toxique.notes} variante="tox-section--note" />

          {/* 2. Reconnaître */}
          {c?.delais?.length
            ? <SignesDelais delais={c.delais} />
            : <SectionFiche icone="ti-activity-heartbeat" titre={t('Signes cliniques')} texte={toxique.signes} />}
          <EspecesTouchees toxique={toxique} espece={espece} />
          {c?.pronostic && <SectionFiche icone="ti-chart-line" titre={t('Pronostic')} texte={c.pronostic} />}

          {/* 3. Comprendre */}
          {plante && <Repli icone="ti-eye" titre={t('Identification')} texte={toxique.identification} />}
          <Repli icone="ti-atom-2" titre={t('Mécanisme')} texte={toxique.mecanisme} />
          {c?.delais?.length > 0 && <Repli icone="ti-activity-heartbeat" titre={t('Signes en détail')} texte={toxique.signes} />}
          {c && <p className="tox-source-fiche">{t('Source')} : {SOURCE_CLINIQUE}, {t('chapitre {n}', { n: c.chap })}.</p>}
        </div>
      </div>

      {photo && (
        <button type="button" className="tox-photo-pleine" onClick={() => setPhoto(false)} aria-label={t('Fermer')}>
          <img src={`/${toxique.dossier}/${toxique.img}`} alt={toxique.titre} />
          <span>{toxique.titre}</span>
        </button>
      )}
    </div>
  )
}

// ─── TIROIR D'URGENCE ─────────────────────────────────────
function numeroAppel(telephone) {
  const m = telephone.match(/^[\d\s-]+/)
  const chiffres = m ? m[0].replace(/\D/g, '') : ''
  return chiffres.length >= 10 ? `+${chiffres.length === 10 ? '1' + chiffres : chiffres}` : null
}

function TiroirUrgence({ onFermer, onQuestions }) {
  const reflexes = [
    { titre: t('Stabiliser'), texte: t('Voies respiratoires, respiration, circulation et état neurologique avant tout le reste.') },
    { titre: t('Identifier le toxique'), texte: t('Quoi, combien et depuis quand. Demande l\'emballage ou une photo.') },
    { titre: t('Décontaminer si c\'est indiqué'), texte: t('Ne fais pas vomir un animal qui convulse, ni après un caustique ou un produit pétrolier.') },
  ]
  return (
    <Tiroir titre={t('Intoxication en cours')} onFermer={onFermer} className="tox-tiroir">
      <section className="tox-tiroir-bloc">
        <h3>{t('Premiers réflexes')}</h3>
        <ol className="tox-reflexes">
          {reflexes.map((r, i) => (
            <li key={i}>
              <span className="tox-reflexe-num">{i + 1}</span>
              <span><strong>{r.titre}</strong>{r.texte}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="tox-tiroir-bloc">
        <h3>{t('Centres antipoison')}</h3>
        <ul className="tox-centres">
          {RESSOURCES.map(r => {
            const numero = numeroAppel(r.telephone)
            return (
              <li key={r.nom} className="tox-centre">
                <span className="tox-centre-texte">
                  <strong>{r.nom}</strong>
                  <span>{r.description}</span>
                  <span>{r.pourQui} · {r.langue}</span>
                  <span className="tox-centre-tel">{r.telephone}</span>
                  {r.web && (
                    <a href={`https://${r.web}`} target="_blank" rel="noopener noreferrer" className="tox-centre-web">
                      <i className="ti ti-world" aria-hidden="true"></i>{r.web}
                    </a>
                  )}
                </span>
                {numero && (
                  <a className="tox-appeler" href={`tel:${numero}`} aria-label={`${t('Appeler')} ${r.nom}`}>
                    <i className="ti ti-phone" aria-hidden="true"></i>{t('Appeler')}
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <button type="button" className="tox-lien" onClick={onQuestions}>
        <i className="ti ti-list-check" aria-hidden="true"></i>
        {t('Questions à poser au propriétaire')}
        <i className="ti ti-chevron-right" aria-hidden="true"></i>
      </button>
    </Tiroir>
  )
}

// ─── VUES DE PRISE EN CHARGE ─────────────────────────────
function useMontrer(cible) {
  const ref = useRef(null)
  useEffect(() => {
    if (cible && ref.current) ref.current.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [cible])
  return ref
}

function VueAntidotes({ cible }) {
  const [ouverts, setOuverts] = useState(() => (cible ? [cible] : []))
  const ref = useMontrer(cible)
  const basculer = id => setOuverts(o => (o.includes(id) ? o.filter(x => x !== id) : [...o, id]))
  return (
    <div className="tox-vue-liste">
      {INTOXICATIONS_ANTIDOTES.map(item => {
        const ouvert = ouverts.includes(item.id)
        return (
          <section key={item.id} ref={item.id === cible ? ref : null} className={`tox-acc${ouvert ? ' ouvert' : ''}${item.id === cible ? ' tox-cible' : ''}`}>
            <button type="button" className="tox-acc-tete" onClick={() => basculer(item.id)} aria-expanded={ouvert}>
              <span className="tox-acc-icone"><i className={`ti ${item.icone}`} aria-hidden="true"></i></span>
              <span className="tox-acc-titre">
                <strong>{item.intoxication}</strong>
                <span>{item.antidotes.map(a => a.generique).join(' · ')}</span>
              </span>
              <i className={`ti ti-chevron-${ouvert ? 'up' : 'down'}`} aria-hidden="true"></i>
            </button>
            {ouvert && (
              <div className="tox-acc-corps">
                {item.antidotes.map(a => (
                  <div key={a.generique} className="tox-antidote">
                    <strong>{a.generique}</strong>
                    <p>{a.notes}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

const puce = actif => `tox-puce${actif ? ' actif' : ''}`

function VueDiagnostic({ cible }) {
  const [sousOnglet, setSousOnglet] = useState(SOUS_ONGLETS_DIAG.some(o => o.id === cible) ? cible : 'toxidromes')
  const [coches, setCoches] = useState({})
  const totalItems = CHECKLIST_ANAMNESE.reduce((n, g) => n + g.items.length, 0)
  const nbCoches = Object.values(coches).filter(Boolean).length
  const basculer = cle => setCoches(c => ({ ...c, [cle]: !c[cle] }))

  return (
    <div className="tox-vue-liste">
      <div className="tox-puces">
        {SOUS_ONGLETS_DIAG.map(o => (
          <button key={o.id} type="button" className={puce(sousOnglet === o.id)} onClick={() => setSousOnglet(o.id)}>
            {t(o.label)}
          </button>
        ))}
      </div>

      {sousOnglet === 'demarche' && (
        <div className="tox-vue-liste">
          <p className="tox-intro">Du tableau clinique vers la suspicion : on observe, on reconnaît un toxidrome, puis on confirme.</p>
          {DEMARCHE_DIAGNOSTIC.map((e, i) => (
            <div key={i} className="tox-etape">
              <span className="tox-reflexe-num">{i + 1}</span>
              <div>
                <strong>{e.titre}</strong>
                <p>{e.detail}</p>
              </div>
            </div>
          ))}
          <p className="tox-source">Source : Blackwell's Small Animal Toxicology, 3e éd.</p>
        </div>
      )}

      {sousOnglet === 'toxidromes' && (
        <div className="tox-vue-liste">
          {TOXIDROMES.map(tx => (
            <div key={tx.nom} className="tox-bloc" style={{ borderLeft: `4px solid ${tx.couleur}` }}>
              <p style={{ fontSize: 15, fontWeight: 700, color: tx.couleur, margin: '0 0 10px 0' }}>{tx.nom}</p>
              {[
                { label: 'Signes', texte: tx.signes },
                { label: 'Classes suspectées', texte: tx.classes },
                { label: 'Test prioritaire', texte: tx.tests, accent: true },
                { label: 'Traitement', texte: tx.traitement, highlight: true },
              ].map((row, j) => (
                <div key={j} style={{ marginBottom: j < 3 ? 8 : 0, ...(row.accent ? { background: `${tx.couleur}18`, borderRadius: 8, padding: '8px 10px' } : {}), ...(row.highlight ? { background: 'var(--bg-secondary)', borderRadius: 8, padding: '8px 10px' } : {}) }}>
                  <span className="tox-etiquette">{row.label}</span>
                  <p className="tox-texte">{row.texte}</p>
                </div>
              ))}
            </div>
          ))}
          <p className="tox-intro" style={{ fontStyle: 'italic' }}>{NOTE_TOXIDROMES}</p>
        </div>
      )}

      {sousOnglet === 'tests' && (
        <div className="labo-ref-tableau">
          <div className="labo-ref-header" style={{ gridTemplateColumns: '1.2fr 1.4fr 1.2fr' }}>
            <span>Test</span>
            <span>Utilité</span>
            <span>Toxiques ciblés</span>
          </div>
          {TESTS_DIAG.map((r, i) => (
            <div key={i} className="labo-ref-ligne" style={{ gridTemplateColumns: '1.2fr 1.4fr 1.2fr' }}>
              <span style={{ fontWeight: 700 }}>{r.test}</span>
              <span style={{ fontSize: 12 }}>{r.utilite}</span>
              <span style={{ fontSize: 12, color: 'var(--accent-red)' }}>{r.toxiques}</span>
            </div>
          ))}
        </div>
      )}

      {sousOnglet === 'labo' && (
        <div className="tox-vue-liste">
          <p className="tox-intro">Lecture inverse : on part d'une anomalie de laboratoire pour remonter aux toxiques possibles.</p>
          <div className="labo-ref-tableau">
            <div className="labo-ref-header" style={{ gridTemplateColumns: '1fr 1.6fr' }}>
              <span>Anomalie de labo</span>
              <span>Toxiques évoqués</span>
            </div>
            {TABLE_LABO.map((r, i) => (
              <div key={i} className="labo-ref-ligne" style={{ gridTemplateColumns: '1fr 1.6fr' }}>
                <span style={{ fontWeight: 700 }}>{r.anomalie}</span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{r.toxiques}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sousOnglet === 'checklist' && (
        <div className="tox-vue-liste">
          <div className="tox-checklist-tete">
            <span>{t('{n} / {total} points couverts', { n: nbCoches, total: totalItems })}</span>
            <button type="button" className="tox-lien-texte" onClick={() => setCoches({})}>{t('Réinitialiser')}</button>
          </div>
          {CHECKLIST_ANAMNESE.map((g, gi) => (
            <div key={gi} className="tox-bloc">
              <p className="tox-bloc-titre">{g.categorie}</p>
              <ul className="tox-checklist">
                {g.items.map((item, ii) => {
                  const cle = `${gi}-${ii}`
                  return (
                    <li key={ii}>
                      <label className={coches[cle] ? 'coche' : ''}>
                        <input type="checkbox" checked={!!coches[cle]} onChange={() => basculer(cle)} />
                        <span>{item}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function VueDecontamination({ cible }) {
  const ref = useMontrer(cible)
  return (
    <div className="tox-vue-liste">
      {DECONTAMINATION.map(d => (
        <div key={d.id} ref={d.id === cible ? ref : null} className={`tox-bloc${d.id === cible ? ' tox-cible' : ''}`}>
          <p className="tox-bloc-titre">{d.methode}</p>
          <p className="tox-texte" style={{ marginBottom: 10 }}>{d.objectif}</p>
          <ul className="tox-points">
            {d.points.map((p, j) => <li key={j}>{p}</li>)}
          </ul>
        </div>
      ))}
    </div>
  )
}

// ─── PAGE ─────────────────────────────────────────────────
export default function Toxicologie() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { skipNextRef } = useContext(NavDirectionContext)

  const agent = CATEGORIES_AGENTS.some(c => c.id === params.get('agent')) ? params.get('agent') : null
  const vue = VUES.find(v => v.id === params.get('vue'))
  const cible = params.get('cible') || ''
  const espece = ESPECES_CONFIG[params.get('espece')] ? params.get('espece') : ''
  const tous = tousLesToxiques()
  const fiche = tous.find(x => x.slug === params.get('fiche'))

  const [recherche, setRecherche] = useState('')
  const [rechercheCat, setRechercheCat] = useState('')
  const [milieu, setMilieu] = useState('toutes')
  const [tri, setTri] = useState('gravite')
  const [tiroirEspeces, setTiroirEspeces] = useState(false)
  const [urgence, setUrgence] = useState(false)

  // Un nouvel écran repart du haut, sauf si une vue doit montrer un élément précis.
  useEffect(() => {
    if (!cible || vue?.id === 'diagnostic') window.scrollTo(0, 0)
  }, [vue?.id, agent]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Change l'adresse. Glissement de page pour un nouvel écran (catégorie,
     vue); sans glissement pour la fiche (elle a sa propre entrée) et le patient. */
  function changer(modifs, { remplacer = false, animer = false } = {}) {
    if (!animer) skipNextRef.current = true
    const p = new URLSearchParams(params)
    Object.entries(modifs).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)))
    setParams(p, { replace: remplacer })
  }

  // Fermer une fiche : on revient en arrière si on y est venu dans l'app.
  function fermerFiche() {
    if (location.key !== 'default') { skipNextRef.current = true; navigate(-1) }
    else changer({ fiche: null }, { remplacer: true })
  }

  function ouvrirVue(id, cibleVue) {
    setUrgence(false)
    changer({ fiche: null, agent: null, vue: id, cible: cibleVue || null }, { animer: true })
  }

  function ouvrirCategorie(id) {
    setRechercheCat('')
    setMilieu('toutes')
    changer({ agent: id }, { animer: true })
  }

  const choisirEspece = id => changer({ espece: id || null }, { remplacer: true })
  const ouvrirFiche = x => changer({ fiche: x.slug })

  const optionsEspeces = useMemo(() => {
    const ids = [...new Set(tous.flatMap(x => x.especes))]
    const ordre = Object.keys(ESPECES_CONFIG)
    return ids.filter(id => ESPECES_CONFIG[id])
      .sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b))
      .map(id => ({ id, label: ESPECES_CONFIG[id].label, icone: ESPECES_CONFIG[id].icone }))
  }, [tous])

  // Gravité d'abord; à gravité égale, ce à quoi le patient est plus sensible.
  const pourPatient = x => !espece || x.especes.includes(espece)
  const trier = liste => [...liste].sort((a, b) =>
    (tri === 'gravite' ? b.niveau - a.niveau : 0) ||
    (propreA(b, espece) ? 1 : 0) - (propreA(a, espece) ? 1 : 0) ||
    a.titre.localeCompare(b.titre, 'fr'))
  const trouve = (x, texte) => correspond(x.nom, texte) || correspond(x.titre, texte)

  const enRecherche = !!cleRecherche(recherche)
  const resultats = enRecherche ? trier(tous.filter(x => trouve(x, recherche))) : []
  const categorie = CATEGORIES_AGENTS.find(c => c.id === agent)
  const liste = agent
    ? trier(tous.filter(x => x.agent === agent && pourPatient(x) &&
      (agent !== 'plantes' || milieu === 'toutes' || x.categorie === milieu) &&
      (!cleRecherche(rechercheCat) || trouve(x, rechercheCat))))
    : []

  // Ligne de Parcourir : nombre pour le patient, puis les plus graves.
  function resume(id) {
    const x = tous.filter(y => y.agent === id && pourPatient(y))
    const mortels = x.filter(y => y.niveau === 5).length
    const graves = x.filter(y => y.niveau === 4).length
    const f = FEMININ.includes(id)
    const grave = mortels
      ? (f ? tn(mortels, '{n} mortelle', '{n} mortelles') : tn(mortels, '{n} mortel', '{n} mortels'))
      : graves ? tn(graves, '{n} très grave', '{n} très graves') : ''
    return { n: x.length, grave }
  }

  const patient = (
    <PuceEspece espece={espece} onChoisir={() => setTiroirEspeces(true)} onEffacer={() => choisirEspece('')} />
  )
  const titreEcran = vue ? vue.label : categorie ? categorie.label : 'Accueil'

  return (
    <div className="tox-page">
      {vue && (
        <>
          {/* Titre dans la page : pendant le glissement, l'ancienne copie de
              la page effacerait un titre posé dans l'en-tête. */}
          <h2 className="tox-vue-titre">
            <IconeMasque svg={vue.svg} taille={24} />
            {t(vue.label)}
          </h2>
          {vue.id === 'antidotes' && <VueAntidotes cible={cible} />}
          {vue.id === 'diagnostic' && <VueDiagnostic cible={cible} />}
          {vue.id === 'decontamination' && <VueDecontamination cible={cible} />}
        </>
      )}

      {!vue && categorie && (
        <>
          <h2 className="tox-vue-titre">
            <IconeMasque svg={categorie.svg} taille={24} />
            {t(categorie.label)}
          </h2>
          <ChampRecherche valeur={rechercheCat} onChange={setRechercheCat} placeholder={t('Rechercher dans {categorie}', { categorie: t(categorie.label).toLowerCase() })} />
          {agent === 'plantes' && (
            <div className="tox-puces">
              {['toutes', ...Object.keys(MILIEUX_PLANTES)].map(id => (
                <button key={id} type="button" className={puce(milieu === id)} onClick={() => setMilieu(id)}>
                  {id === 'toutes' ? t('Toutes') : t(MILIEUX_PLANTES[id])}
                </button>
              ))}
            </div>
          )}
          <div className="tox-liste-tete">
            <span className="tox-liste-tete-gauche">
              {patient}
              <span className="tox-liste-compte">{tn(liste.length, '{n} élément', '{n} éléments')}</span>
            </span>
            <button type="button" className="tox-outil" onClick={() => setTri(x => (x === 'gravite' ? 'alpha' : 'gravite'))}>
              <i className="ti ti-arrows-sort" aria-hidden="true"></i>{tri === 'gravite' ? t('Gravité') : t('A à Z')}
            </button>
          </div>
          <section className="tox-liste">
            {liste.map(x => <CarteToxique key={x.slug} toxique={x} espece={espece} onOuvrir={ouvrirFiche} />)}
            {liste.length === 0 && (
              <p className="tox-vide">
                {cleRecherche(rechercheCat) ? t('Aucun toxique ne correspond.') : t('Rien dans cette catégorie pour cette espèce.')}
                {espece && <button type="button" className="tox-lien-texte" onClick={() => choisirEspece('')}>{t('Toutes les espèces')}</button>}
              </p>
            )}
          </section>
        </>
      )}

      {!vue && !categorie && (
        <>
          <div className="tox-question">
            <h2>{t('Qu\'a-t-il avalé ou touché?')}</h2>
            <ChampRecherche grand valeur={recherche} onChange={setRecherche} placeholder={t('Plante, aliment, médicament, produit...')} />
            <div className="tox-contexte">
              <span>{t('Patient')}</span>
              {patient}
            </div>
          </div>

          {enRecherche ? (
            <section className="tox-liste">
              <p className="tox-liste-compte">{tn(resultats.length, '{n} résultat', '{n} résultats')}</p>
              {resultats.map(x => <CarteToxique key={x.slug} toxique={x} espece={espece} avecCategorie onOuvrir={ouvrirFiche} />)}
              {resultats.length === 0 && <p className="tox-vide">{t('Aucun toxique ne correspond.')}</p>}
            </section>
          ) : (
            <>
              <div className="tox-portes">
                <button type="button" className="tox-porte tox-porte--urgence" onClick={() => setUrgence(true)}>
                  <i className="ti ti-phone" aria-hidden="true"></i>
                  <strong>{t('Appeler un centre antipoison')}</strong>
                  <span>{t('et les 3 premiers réflexes')}</span>
                </button>
                <button type="button" className="tox-porte tox-porte--signes" onClick={() => ouvrirVue('diagnostic')}>
                  <IconeMasque svg="/icone-tox-diagnostic.svg" taille={24} />
                  <strong>{t('Partir des signes')}</strong>
                  <span>{t('On ne sait pas ce qu\'il a pris')}</span>
                </button>
              </div>

              <section className="tox-bloc-section">
                <h2 className="tox-titre-section">
                  <span>{t('Parcourir')}</span>
                  {espece && <span>{t('pour : {espece}', { espece: nomEspece(espece) })}</span>}
                </h2>
                <ul className="tox-parcourir">
                  {CATEGORIES_AGENTS.map(c => {
                    const r = resume(c.id)
                    return (
                      <li key={c.id}>
                        <button type="button" onClick={() => ouvrirCategorie(c.id)}>
                          <span className="tox-parcourir-icone"><IconeMasque svg={c.svg} taille={22} /></span>
                          <span className="tox-parcourir-texte">
                            <strong>{t(c.label)}</strong>
                            <span>{r.n}{r.grave && <> · <em>{r.grave}</em></>}</span>
                          </span>
                          <i className="ti ti-chevron-right" aria-hidden="true"></i>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>

              <section className="tox-bloc-section">
                <h2 className="tox-titre-section"><span>{t('Protocoles')}</span></h2>
                <div className="tox-protocoles">
                  {VUES.filter(v => v.id !== 'diagnostic').map(v => (
                    <button key={v.id} type="button" className="tox-protocole" onClick={() => ouvrirVue(v.id)}>
                      <IconeMasque svg={v.svg} taille={22} />
                      <span>{t(v.label)}</span>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}
        </>
      )}

      <SignalerErreur categorie="Toxicologie" page={`Toxicologie : ${titreEcran}`} icone="ti-skull" />

      {fiche && (
        <Fiche
          key={fiche.slug}
          toxique={fiche}
          espece={espece}
          onFermer={fermerFiche}
          onVue={ouvrirVue}
          onUrgence={() => setUrgence(true)}
        />
      )}

      {urgence && (
        <TiroirUrgence onFermer={() => setUrgence(false)} onQuestions={() => ouvrirVue('diagnostic', 'checklist')} />
      )}

      {tiroirEspeces && (
        <TiroirEspeces
          titre={t('Pour quelle espèce?')}
          options={optionsEspeces}
          valeur={espece}
          onChange={choisirEspece}
          onFermer={() => setTiroirEspeces(false)}
        />
      )}
    </div>
  )
}
