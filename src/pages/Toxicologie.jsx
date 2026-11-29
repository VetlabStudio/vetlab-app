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

/* Toxicologie.
   Écran principal : bandeau d'urgence, 4 boutons de prise en charge,
   5 catégories d'agents (collées à la liste qu'elles filtrent), recherche
   dans toutes les catégories, filtre par espèce et liste triée par gravité.
   L'adresse garde l'état pour que le bouton Retour du téléphone suive :
   ?agent=... (catégorie), ?fiche=... (fiche ouverte), ?vue=... (antidotes,
   diagnostic, décontamination, ressources) et ?cible=... (élément à montrer). */

const VUES = [
  { id: 'antidotes', label: 'Antidotes', svg: '/icone-tox-antidotes.svg' },
  { id: 'diagnostic', label: 'Aide au diagnostic', svg: '/icone-tox-diagnostic.svg' },
  { id: 'decontamination', label: 'Décontamination', svg: '/icone-tox-decontamination.svg' },
  { id: 'ressources', label: 'Ressources', svg: '/icone-tox-ressources.svg' },
]

const SOUS_ONGLETS_DIAG = [
  { id: 'demarche', label: 'Démarche' },
  { id: 'toxidromes', label: 'Toxidromes' },
  { id: 'tests', label: 'Tests' },
  { id: 'labo', label: 'Anomalies de labo' },
  { id: 'checklist', label: 'Questions au propriétaire' },
]

const MAX_ESPECES_CARTE = 4
const LONG_TEXTE = 260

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

// ─── ESPÈCES : pastilles, les plus sensibles en premier et en couleur ──
function Especes({ especes = [], sensibles = [], max }) {
  const triees = [...especes].sort((a, b) => (sensibles.includes(b) ? 1 : 0) - (sensibles.includes(a) ? 1 : 0))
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
            className={`tox-espece${sensible ? ' tox-espece--sensible' : ''}`}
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

function CarteToxique({ toxique, avecCategorie, onOuvrir }) {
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
        <Especes especes={toxique.especes} sensibles={toxique.sensibles} max={MAX_ESPECES_CARTE} />
      </span>
    </button>
  )
}

// ─── SECTION DE FICHE (accordéon si le texte est long) ───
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

// ─── FICHE PLEIN ÉCRAN ────────────────────────────────────
function Fiche({ toxique, onFermer, onVue, onUrgence }) {
  const [photo, setPhoto] = useState(false)

  useEffect(() => {
    const touche = e => { if (e.key === 'Escape') (photo ? setPhoto(false) : onFermer()) }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [photo, onFermer])

  const plante = toxique.agent === 'plantes'
  const sous = [toxique.sous, toxique.categorie && t(MILIEUX_PLANTES[toxique.categorie])].filter(Boolean).join(' · ')
  const antidote = toxique.antidote && INTOXICATIONS_ANTIDOTES.find(a => a.id === toxique.antidote)
  const aPhoto = !!(toxique.img && toxique.dossier)

  const identification = plante && <SectionFiche icone="ti-eye" titre={t('Identification')} texte={toxique.identification} />
  const signes = <SectionFiche icone="ti-activity-heartbeat" titre={t('Signes cliniques')} texte={toxique.signes} />
  const mecanisme = <SectionFiche icone="ti-atom-2" titre={t('Mécanisme')} texte={toxique.mecanisme} />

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
            <div className="tox-fiche-ligne">
              <Gravite niveau={toxique.niveau} libelle={toxique.libelle} />
              <Especes especes={toxique.especes} sensibles={toxique.sensibles} />
            </div>
            {toxique.sensibles?.length > 0 && (
              <p className="tox-legende"><span aria-hidden="true"></span>{t('Espèce plus sensible')}</p>
            )}
          </div>

          {toxique.pasEmese && (
            <div className="tox-alerte" role="note">
              <i className="ti ti-alert-triangle" aria-hidden="true"></i>
              <div>
                <strong>{t('Ne pas faire vomir')}</strong>
                <p>{toxique.pasEmese}</p>
              </div>
            </div>
          )}

          {/* Plante : on l'identifie d'abord. Les autres : les signes d'abord. */}
          {plante ? <>{identification}{signes}{mecanisme}</> : <>{signes}{mecanisme}</>}
          <SectionFiche icone="ti-info-circle" titre={t('À noter')} texte={toxique.notes} variante="tox-section--note" />

          <h3 className="tox-titre-section">{t('Prise en charge')}</h3>
          <div className="tox-prise">
            <button type="button" className="tox-prise-btn" onClick={() => onVue('decontamination', toxique.decon)}>
              <IconeMasque svg="/icone-tox-decontamination.svg" taille={22} />
              <span>{t('Décontamination')}</span>
            </button>
            {antidote ? (
              <button type="button" className="tox-prise-btn" onClick={() => onVue('antidotes', antidote.id)}>
                <IconeMasque svg="/icone-tox-antidotes.svg" taille={22} />
                <span>{tn(antidote.antidotes.length, 'Antidote', 'Antidotes')}</span>
              </button>
            ) : (
              <button type="button" className="tox-prise-btn" onClick={onUrgence}>
                <i className="ti ti-phone" aria-hidden="true"></i>
                <span>{t('Centres antipoison')}</span>
              </button>
            )}
          </div>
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
                  <span>{r.pourQui} · {r.langue}</span>
                  <span className="tox-centre-tel">{r.telephone}</span>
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
  const [sousOnglet, setSousOnglet] = useState(SOUS_ONGLETS_DIAG.some(o => o.id === cible) ? cible : 'demarche')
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

function VueRessources() {
  return (
    <div className="tox-vue-liste">
      {RESSOURCES.map(r => {
        const numero = numeroAppel(r.telephone)
        return (
          <div key={r.nom} className="tox-bloc">
            <p className="tox-bloc-titre">{r.nom}</p>
            <p className="tox-texte">{r.description}</p>
            <p className="tox-ressource-pour">{t('Pour')} : {r.pourQui} · {r.langue}</p>
            <div className="tox-ressource-liens">
              {numero ? (
                <a href={`tel:${numero}`}><i className="ti ti-phone" aria-hidden="true"></i>{r.telephone}</a>
              ) : (
                <span><i className="ti ti-phone" aria-hidden="true"></i>{r.telephone}</span>
              )}
              {r.web && (
                <a href={`https://${r.web}`} target="_blank" rel="noopener noreferrer">
                  <i className="ti ti-world" aria-hidden="true"></i>{r.web}
                </a>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── PAGE ─────────────────────────────────────────────────
export default function Toxicologie() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { skipNextRef } = useContext(NavDirectionContext)

  const agent = CATEGORIES_AGENTS.some(c => c.id === params.get('agent')) ? params.get('agent') : 'plantes'
  const vue = VUES.find(v => v.id === params.get('vue'))
  const cible = params.get('cible') || ''
  const tous = tousLesToxiques()
  const fiche = tous.find(x => x.slug === params.get('fiche'))

  const [recherche, setRecherche] = useState('')
  const [milieu, setMilieu] = useState('toutes')
  const [especes, setEspeces] = useState([])
  const [tri, setTri] = useState('gravite')
  const [tiroirEspeces, setTiroirEspeces] = useState(false)
  const [urgence, setUrgence] = useState(false)

  // Une nouvelle vue repart du haut, sauf si elle doit montrer un élément précis.
  useEffect(() => {
    if (!cible || vue?.id === 'diagnostic') window.scrollTo(0, 0)
  }, [vue?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Change l'adresse. Sans glissement de page, sauf pour ouvrir une vue
     (antidotes, diagnostic...) : la fiche a sa propre entrée à l'écran. */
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
    changer({ fiche: null, vue: id, cible: cibleVue || null }, { animer: true })
  }

  const optionsEspeces = useMemo(() => {
    const ids = [...new Set(tous.flatMap(x => x.especes))]
    return ids.filter(id => ESPECES_CONFIG[id]).map(id => ({ id, label: ESPECES_CONFIG[id].label, icone: ESPECES_CONFIG[id].icone }))
  }, [tous])

  const pourEspeces = x => !especes.length || x.especes.some(e => especes.includes(e))
  const trier = liste => [...liste].sort((a, b) =>
    (tri === 'gravite' ? b.niveau - a.niveau : 0) || a.titre.localeCompare(b.titre, 'fr'))

  const enRecherche = !!cleRecherche(recherche)
  const resultats = enRecherche
    ? trier(tous.filter(x => correspond(x.nom, recherche) || correspond(x.titre, recherche)))
    : []
  const liste = trier(tous.filter(x => x.agent === agent && pourEspeces(x) && (agent !== 'plantes' || milieu === 'toutes' || x.categorie === milieu)))
  const compte = id => tous.filter(x => x.agent === id && pourEspeces(x)).length
  const categorie = CATEGORIES_AGENTS.find(c => c.id === agent)

  const libelleEspeces = especes.length === 0
    ? t('Espèce')
    : especes.length === 1 ? ESPECES_CONFIG[especes[0]]?.label : tn(especes.length, '{n} espèce', '{n} espèces')

  const ouvrirFiche = x => changer({ fiche: x.slug })

  return (
    <div className="tox-page">
      {vue ? (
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
          {vue.id === 'ressources' && <VueRessources />}
        </>
      ) : (
        <>
          <button type="button" className="tox-urgence" onClick={() => setUrgence(true)}>
            <span className="tox-urgence-icone"><i className="ti ti-phone" aria-hidden="true"></i></span>
            <span className="tox-urgence-texte">{t('Intoxication en cours?')}</span>
            <span className="tox-urgence-lien">{t('Centres antipoison')}<i className="ti ti-chevron-right" aria-hidden="true"></i></span>
          </button>

          <section className="tox-bloc-section">
            <h2 className="tox-titre-section">{t('Prise en charge')}</h2>
            <div className="tox-prise">
              {VUES.map(v => (
                <button key={v.id} type="button" className="tox-prise-btn" onClick={() => ouvrirVue(v.id)}>
                  <IconeMasque svg={v.svg} taille={22} />
                  <span>{t(v.label)}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="tox-bloc-section">
            <h2 className="tox-titre-section">{t('Agents toxiques')}</h2>
            <div className="tox-agents">
              {CATEGORIES_AGENTS.map(c => (
                <button
                  key={c.id}
                  type="button"
                  className={`tox-agent${!enRecherche && agent === c.id ? ' actif' : ''}`}
                  aria-pressed={!enRecherche && agent === c.id}
                  onClick={() => { setRecherche(''); changer({ agent: c.id }, { remplacer: true }) }}
                >
                  <IconeMasque svg={c.svg} taille={26} />
                  <span className="tox-agent-nom">{t(c.label)}</span>
                  <span className="tox-agent-compte">{compte(c.id)}</span>
                </button>
              ))}
            </div>
          </section>

          <div className="tox-recherche">
            <i className="ti ti-search" aria-hidden="true"></i>
            <input
              type="search"
              value={recherche}
              onChange={e => setRecherche(e.target.value)}
              placeholder={t('Rechercher un toxique')}
              aria-label={t('Rechercher un toxique')}
              enterKeyHint="search"
            />
            {recherche && (
              <button type="button" onClick={() => setRecherche('')} aria-label={t('Effacer la recherche')}>
                <i className="ti ti-x" aria-hidden="true"></i>
              </button>
            )}
          </div>

          {enRecherche ? (
            <section className="tox-liste">
              <p className="tox-liste-compte">{tn(resultats.length, '{n} résultat', '{n} résultats')}</p>
              {resultats.map(x => <CarteToxique key={x.slug} toxique={x} avecCategorie onOuvrir={ouvrirFiche} />)}
              {resultats.length === 0 && <p className="tox-vide">{t('Aucun toxique ne correspond.')}</p>}
            </section>
          ) : (
            <section className="tox-liste">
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
                <span className="tox-liste-compte">{tn(liste.length, '{n} élément', '{n} éléments')} · {t(categorie.label)}</span>
                <span className="tox-liste-outils">
                  <button type="button" className={`tox-outil${especes.length ? ' actif' : ''}`} onClick={() => setTiroirEspeces(true)}>
                    <i className="ti ti-paw" aria-hidden="true"></i>{libelleEspeces}
                  </button>
                  <button type="button" className="tox-outil" onClick={() => setTri(x => (x === 'gravite' ? 'alpha' : 'gravite'))}>
                    <i className="ti ti-arrows-sort" aria-hidden="true"></i>{tri === 'gravite' ? t('Gravité') : t('A à Z')}
                  </button>
                </span>
              </div>
              {liste.map(x => <CarteToxique key={x.slug} toxique={x} onOuvrir={ouvrirFiche} />)}
              {liste.length === 0 && (
                <p className="tox-vide">
                  {t('Rien dans cette catégorie pour cette espèce.')}
                  {especes.length > 0 && <button type="button" className="tox-lien-texte" onClick={() => setEspeces([])}>{t('Toutes les espèces')}</button>}
                </p>
              )}
            </section>
          )}
        </>
      )}

      <SignalerErreur categorie="Toxicologie" page={`Toxicologie : ${vue ? vue.label : categorie.label}`} icone="ti-skull" />

      {fiche && (
        <Fiche
          key={fiche.slug}
          toxique={fiche}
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
          titre={t('Filtrer par espèce')}
          options={optionsEspeces}
          valeur={especes}
          multiple
          onChange={id => setEspeces(e => (e.includes(id) ? e.filter(x => x !== id) : [...e, id]))}
          onFermer={() => setTiroirEspeces(false)}
        />
      )}
    </div>
  )
}
