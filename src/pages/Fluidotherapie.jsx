import { useState, useMemo, useEffect, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { t, decimal, enAnglais } from '../lib/i18n'
import SelecteurEspece from '../components/SelecteurEspece'

/* ─── TABLEAU DÉSHYDRATATION ──────────────────────────────
   resume : ligne courte affichée sous la valeur choisie
   signes : texte complet, affiché dans le popup
   min    : borne inférieure servant à retrouver la rangée   */
const TABLEAU_DESHYDRATATION = [
  {
    degre: '< 5 %',
    min: 0,
    resume: t('Aucune anomalie visible.'),
    signes: t('Aucune anomalie visible.'),
  },
  {
    degre: '5-6 %',
    min: 5,
    resume: t('Élasticité cutanée légèrement diminuée, muqueuses humides.'),
    signes: t('Perte modérée de l\'élasticité cutanée. Lorsqu\'on pince la peau, elle revient légèrement plus lentement à sa position normale. Les muqueuses restent toutefois humides.'),
  },
  {
    degre: '6-8 %',
    min: 6,
    resume: t('Pli cutané nettement ralenti, TRC parfois supérieur à 2 s.'),
    signes: t('Le pli cutané met clairement plus de temps à se remettre en place. Le temps de remplissage capillaire (TRC) peut être prolongé (>2 secondes).'),
  },
  {
    degre: '10-12 %',
    min: 10,
    resume: t('Pli cutané persistant, TRC très lent, yeux enfoncés, muqueuses sèches.'),
    signes: t('Déshydratation sévère. La peau reste en position pincée, le TRC est très lent, les yeux sont profondément enfoncés et les muqueuses sont sèches, collantes ou pâles.'),
  },
  {
    degre: '12-15 %',
    min: 12,
    resume: t('État de choc probable, urgence vitale.'),
    signes: t('Déshydratation extrême, souvent mortelle. L\'état de choc est généralement manifeste, avec effondrement cardiovasculaire et détresse systémique. La mort peut survenir sans traitement d\'urgence immédiat.'),
  },
]

function rangeeDeshydratation(valeur) {
  let rangee = TABLEAU_DESHYDRATATION[0]
  for (const row of TABLEAU_DESHYDRATATION) {
    if (valeur >= row.min) rangee = row
  }
  return rangee
}

/* ─── FORMULES MAINTENANCE ──────────────────────────────── */
/* label : la formule telle qu'affichée dans la liste (le résultat est en ml/h),
   dans la police de l'app ; l'exposant 0,75 en vrai exposant. */
const EXPOSANT = <sup>{decimal('0.75')}</sup>
const FORMULES = {
  chien: [
    { id: 'resting', court: 'RER',      label: <>132 × kg{EXPOSANT} ÷ 24</>, calc: p => 132 * Math.pow(p, 0.75) / 24 },
    { id: 'simple',  court: 'Simple',   label: t('60 ml/kg/jour'),      calc: p => (60 * p) / 24 },
    { id: 'linear',  court: 'Linéaire', label: '(30 × kg + 70) ÷ 24',   calc: p => (30 * p + 70) / 24 },
  ],
  chat: [
    { id: 'resting', court: 'RER',      label: <>80 × kg{EXPOSANT} ÷ 24</>,  calc: p => 80 * Math.pow(p, 0.75) / 24 },
    { id: 'simple',  court: 'Simple',   label: t('40 ml/kg/jour'),      calc: p => (40 * p) / 24 },
    { id: 'linear',  court: 'Linéaire', label: '(30 × kg + 70) ÷ 24',   calc: p => (30 * p + 70) / 24 },
  ],
}

const VALEURS_DESHY = [5, 6, 8, 10, 12]
const DUREES = [4, 6, 8, 12, 24]
const VOLUMES_SAC = [250, 500, 1000]

/* ─── UTILITAIRES ───────────────────────────────────────── */
function fmt(valeur, decimales = 1) {
  if (!isFinite(valeur)) return '0'
  const arrondi = Math.round(valeur * Math.pow(10, decimales)) / Math.pow(10, decimales)
  return decimal(arrondi)
}

// Volume entier avec séparateur de milliers : « 1 859 ».
function entier(valeur) {
  return Math.round(valeur).toLocaleString(enAnglais ? 'en-CA' : 'fr-CA')
}

// « Réinitialiser » va dans l'en-tête de l'app, à droite du titre.
const sansAbonnement = () => () => {}
const lireEntete = () => document.querySelector('.header')

const CLE_PREFS = 'fluido-prefs'

function lirePrefs() {
  try {
    return JSON.parse(localStorage.getItem(CLE_PREFS)) || {}
  } catch {
    return {}
  }
}

function ecrirePrefs(prefs) {
  try {
    localStorage.setItem(CLE_PREFS, JSON.stringify(prefs))
  } catch {
    /* stockage indisponible, sans conséquence */
  }
}

/* Chambre compte-gouttes, comme au chevet.
   Une vraie goutte tombe toujours à la même vitesse : c'est le délai
   entre deux gouttes qui change avec le débit. La goutte grossit à
   l'embout, se détache, tombe en un temps fixe et touche la surface.
   Le son (s'il est activé) joue au moment de l'impact.
   Au-delà de 4 gouttes par seconde, on montre un filet continu. */
const CHUTE_MS = 260   // temps de chute, le même à tous les débits
const ECLAT_MS = 90    // l'éclaboussure à la surface

function bipGoutte(ctx) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.type = 'square'
  osc.frequency.value = 880
  gain.gain.setValueAtTime(0.6, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08)
  osc.start()
  osc.stop(ctx.currentTime + 0.08)
}

function ChambreGouttes({ gttsParMin, sonActif }) {
  const goutteRef = useRef(null)
  const periode = 60000 / gttsParMin
  const filet = periode < 250

  useEffect(() => {
    if (!(periode > 0) || !isFinite(periode)) return
    // Débit rapide : la chute et l'éclaboussure se raccourcissent pour tenir dans le cycle.
    const chute = Math.min(CHUTE_MS, periode * 0.5)
    const eclat = Math.min(ECLAT_MS, periode * 0.2)
    const impact = periode - eclat  // moment de l'impact dans le cycle (ms)

    let animation = null
    const goutte = goutteRef.current
    const mouvementReduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (goutte && !filet && !mouvementReduit && goutte.animate) {
      animation = goutte.animate([
        // la goutte grossit à l'embout pendant presque tout le délai
        { offset: 0, transform: 'translateY(0) scale(0.3)', opacity: 0, easing: 'ease-out' },
        // détachée : chute accélérée par la gravité
        { offset: (impact - chute) / periode, transform: 'translateY(0) scale(1)', opacity: 1, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
        // impact sur la surface du soluté
        { offset: impact / periode, transform: 'translateY(21px) scale(1)', opacity: 1, easing: 'ease-out' },
        { offset: 1, transform: 'translateY(24px) scale(1.4, 0.4)', opacity: 0 },
      ], { duration: periode, iterations: Infinity })
    }

    /* Son : réglé sur l'horloge de l'animation à chaque goutte, pour
       rester calé sur l'impact même après plusieurs minutes. */
    let audio = null
    let minuterie = null
    if (sonActif) {
      audio = new (window.AudioContext || window.webkitAudioContext)()
      const debut = performance.now()
      const suivant = () => {
        const temps = animation?.currentTime ?? (performance.now() - debut)
        let attente = impact - (temps % periode)
        if (attente < 5) attente += periode
        minuterie = setTimeout(() => {
          bipGoutte(audio)
          suivant()
        }, attente)
      }
      suivant()
    }

    return () => {
      animation?.cancel()
      clearTimeout(minuterie)
      audio?.close()
    }
  }, [periode, filet, sonActif])

  return (
    <span className="chambre-gouttes" aria-hidden="true">
      {filet ? <i className="filet" /> : <i ref={goutteRef} className="goutte" />}
    </span>
  )
}

export default function Fluidotherapie() {
  const navigate = useNavigate()
  // Préférences lues une seule fois, au premier affichage.
  const [prefsInitiales] = useState(lirePrefs)

  /* ─── ÉTAT : PATIENT ─────────────────────────────────── */
  const [espece, setEspece] = useState(prefsInitiales.espece || 'chien')
  const [poids, setPoids] = useState('')
  const [unitePoids, setUnitePoids] = useState(prefsInitiales.unitePoids || 'kg')

  /* ─── ÉTAT : BESOINS ─────────────────────────────────── */
  const [formuleId, setFormuleId] = useState(prefsInitiales.formuleId || 'resting')
  const [deshyActive, setDeshyActive] = useState(false)
  const [deshyChoix, setDeshyChoix] = useState(null)   // nombre, 'autre', ou null
  const [deshyAutre, setDeshyAutre] = useState('')
  const [pertesActive, setPertesActive] = useState(false)
  const [pertesValeur, setPertesValeur] = useState('')

  /* ─── ÉTAT : ADMINISTRATION ──────────────────────────── */
  const [duree, setDuree] = useState(24)

  /* ─── ÉTAT : GOUTTES ─────────────────────────────────── */
  const [gouttesOuvert, setGouttesOuvert] = useState(false)
  const [debitSaisi, setDebitSaisi] = useState('')      // '' = hérite du calcul
  const [facteurManuel, setFacteurManuel] = useState(null) // null = automatique
  const [sonActif, setSonActif] = useState(false)

  /* ─── ÉTAT : INTERFACE ───────────────────────────────── */
  const [popupDeshy, setPopupDeshy] = useState(false)
  const [detailOuvert, setDetailOuvert] = useState(false)
  const [volumeSac, setVolumeSac] = useState(500)
  const [annulation, setAnnulation] = useState(null)
  const [copie, setCopie] = useState(false)

  const entete = useSyncExternalStore(sansAbonnement, lireEntete, () => null)
  /* ─── PRÉFÉRENCES PERSISTANTES ───────────────────────── */
  useEffect(() => {
    ecrirePrefs({ espece, unitePoids, formuleId })
  }, [espece, unitePoids, formuleId])

  /* ─── HAUTEUR RÉELLE DE LA NAVIGATION DU BAS ─────────
     La barre collante doit se poser juste au-dessus de la
     nav, dont la hauteur varie selon l'appareil.          */
  useEffect(() => {
    const nav = document.querySelector('.bottom-nav-v2, .bottom-nav')
    if (!nav) return
    const majHauteur = () => {
      document.documentElement.style.setProperty('--fluido-nav-h', `${nav.offsetHeight}px`)
    }
    majHauteur()
    const observateur = new ResizeObserver(majHauteur)
    observateur.observe(nav)
    window.addEventListener('resize', majHauteur)
    return () => {
      observateur.disconnect()
      window.removeEventListener('resize', majHauteur)
    }
  }, [])

  /* ─── CALCULS ────────────────────────────────────────── */
  const poidsKg = useMemo(() => {
    const p = parseFloat(poids)
    if (!p || p <= 0) return 0
    return unitePoids === 'lb' ? p / 2.205 : p
  }, [poids, unitePoids])

  const formuleActive = useMemo(() => {
    const liste = FORMULES[espece]
    return liste.find(f => f.id === formuleId) || liste[0]
  }, [espece, formuleId])

  const maintenance = useMemo(() => {
    if (poidsKg <= 0) return 0
    return formuleActive.calc(poidsKg)
  }, [poidsKg, formuleActive])

  const pourcentDeshy = useMemo(() => {
    if (!deshyActive) return 0
    if (deshyChoix === 'autre') return parseFloat(deshyAutre) || 0
    return deshyChoix || 0
  }, [deshyActive, deshyChoix, deshyAutre])

  const deficitFluide = useMemo(() => {
    if (poidsKg <= 0 || pourcentDeshy <= 0) return 0
    return poidsKg * (pourcentDeshy / 100) * 1000
  }, [poidsKg, pourcentDeshy])

  const pertes = useMemo(() => {
    if (!pertesActive) return 0
    return parseFloat(pertesValeur) || 0
  }, [pertesActive, pertesValeur])

  const aRemplacer = deficitFluide > 0 || pertes > 0

  const debitRemplacement = useMemo(() => {
    if (!aRemplacer || duree <= 0) return 0
    return (deficitFluide + pertes) / duree
  }, [aRemplacer, deficitFluide, pertes, duree])

  const debitHoraire = maintenance + debitRemplacement

  /* ─── GOUTTES ────────────────────────────────────────── */
  const debitPourGtts = debitSaisi !== '' ? (parseFloat(debitSaisi) || 0) : debitHoraire
  const facteurAuto = debitPourGtts > 0 && debitPourGtts < 100 ? 60 : 15
  const facteurGtts = facteurManuel ?? facteurAuto
  const gttsParMin = debitPourGtts > 0 && facteurGtts > 0 ? (debitPourGtts * facteurGtts) / 60 : 0
  const gttsPar15Sec = gttsParMin / 4
  const dureeSac = debitPourGtts > 0 ? volumeSac / debitPourGtts : 0

  const aDesDonnees = poids !== '' || deshyActive || pertesActive || debitSaisi !== ''

  /* ─── RÉINITIALISATION ───────────────────────────────── */
  function reinitialiser() {
    setAnnulation({
      poids, deshyActive, deshyChoix, deshyAutre,
      pertesActive, pertesValeur, duree, gouttesOuvert, debitSaisi, facteurManuel,
    })
    setPoids('')
    setDeshyActive(false)
    setDeshyChoix(null)
    setDeshyAutre('')
    setPertesActive(false)
    setPertesValeur('')
    setDuree(24)
    setGouttesOuvert(false)
    setDebitSaisi('')
    setFacteurManuel(null)
    setDetailOuvert(false)
  }

  function annulerReinitialisation() {
    if (!annulation) return
    setPoids(annulation.poids)
    setDeshyActive(annulation.deshyActive)
    setDeshyChoix(annulation.deshyChoix)
    setDeshyAutre(annulation.deshyAutre)
    setPertesActive(annulation.pertesActive)
    setPertesValeur(annulation.pertesValeur)
    setDuree(annulation.duree)
    setGouttesOuvert(annulation.gouttesOuvert)
    setDebitSaisi(annulation.debitSaisi)
    setFacteurManuel(annulation.facteurManuel)
    setAnnulation(null)
  }

  useEffect(() => {
    if (!annulation) return
    const minuterie = setTimeout(() => setAnnulation(null), 6000)
    return () => clearTimeout(minuterie)
  }, [annulation])

  /* ─── COPIE DU RÉSULTAT ──────────────────────────────── */
  async function copierResultat() {
    const lignes = [
      t('Fluidothérapie, {espece} {poids} kg', { espece: (espece === 'chat' ? t('Chat') : t('Chien')), poids: fmt(poidsKg, 2) }),
      t('Entretien ({formule}) : {debit} ml/h', { formule: t(formuleActive.court), debit: fmt(maintenance) }),
    ]
    if (deficitFluide > 0) lignes.push(t('Déficit {pct} % : {vol} ml', { pct: fmt(pourcentDeshy), vol: fmt(deficitFluide, 0) }))
    if (pertes > 0) lignes.push(t('Pertes en cours : {vol} ml', { vol: fmt(pertes, 0) }))
    lignes.push(
      aRemplacer
        ? t('Débit : {debit} ml/h pendant {duree} h', { debit: fmt(debitHoraire), duree })
        : t('Débit : {debit} ml/h', { debit: fmt(debitHoraire) })
    )
    if (gttsParMin > 0) lignes.push(t('Gouttes : {gtt} gtt/min ({facteur} gtt/ml)', { gtt: fmt(gttsParMin), facteur: facteurGtts }))

    try {
      await navigator.clipboard.writeText(lignes.join('\n'))
      setCopie(true)
      setTimeout(() => setCopie(false), 2000)
    } catch {
      /* presse-papiers indisponible */
    }
  }

  const rangeeActive = pourcentDeshy > 0 ? rangeeDeshydratation(pourcentDeshy) : null

  return (
    <div className="page-calculateurs fluido-page">

      {/* ─── RÉINITIALISER, DANS L'EN-TÊTE ──────────────── */}
      {entete && createPortal(
        <button
          type="button"
          className="fluido-reset"
          onClick={reinitialiser}
          disabled={!aDesDonnees}
          aria-label={t('Réinitialiser le calcul')}
        >
          <i className="ti ti-refresh" aria-hidden="true"></i>
          {t('Réinitialiser')}
        </button>,
        entete,
      )}

      <div className="calc-form fluido-contenu">

        {/* ═══ PATIENT : ESPÈCE ET POIDS SUR UNE LIGNE ═════ */}
        <div className="fluido-carte fluido-patient">
          <div className="fluido-patient-ligne">
            <div className="fluido-espece">
              <SelecteurEspece valeur={espece} onChange={setEspece} />
            </div>
            <div className="fluido-poids-champ">
              <input
                id="fluido-poids"
                type="text"
                inputMode="decimal"
                value={poids}
                onChange={e => setPoids(e.target.value.replace(',', '.'))}
                placeholder={t('Poids')}
                aria-label={t('Poids de l\'animal')}
              />
              <div className="fluido-unites" role="radiogroup" aria-label={t('Unité de poids')}>
                {['kg', 'lb'].map(u => (
                  <button
                    key={u}
                    type="button"
                    role="radio"
                    aria-checked={unitePoids === u}
                    className={unitePoids === u ? 'actif' : ''}
                    onClick={() => setUnitePoids(u)}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {poids === '' && (
            <p className="fluido-note-poids">{t('Entre le poids de l\'animal pour calculer le débit.')}</p>
          )}
          {poids !== '' && poidsKg <= 0 && (
            <p className="fluido-erreur">{t('Poids invalide, entrez une valeur supérieure à 0.')}</p>
          )}
          {unitePoids === 'lb' && poidsKg > 0 && (
            <p className="fluido-poids-kg">{t('Soit {kg} kg', { kg: decimal(poidsKg.toFixed(1)) })}</p>
          )}
        </div>

        {poidsKg > 0 && (
          <>
            {/* ═══ DÉBIT D'ENTRETIEN ════════════════════════ */}
            <div className="fluido-carte fluido-entretien">
              <span className="fluido-etiquette">{t('Débit d\'entretien')}</span>
              <strong className="fluido-entretien-valeur">{fmt(maintenance)} <span>ml/h</span></strong>
              <span className="fluido-entretien-jour">{t('{ml} ml par 24 h', { ml: entier(maintenance * 24) })}</span>
            </div>

            {/* ═══ FORMULE, TOUJOURS VISIBLE ════════════════ */}
            <section className="fluido-section">
              <h2 className="fluido-section-entete">{t('Formule')}</h2>
              <div className="fluido-formules-liste" role="radiogroup" aria-label={t('Formule')}>
                {FORMULES[espece].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={formuleActive.id === f.id}
                    className={`fluido-formule${formuleActive.id === f.id ? ' actif' : ''}`}
                    onClick={() => setFormuleId(f.id)}
                  >
                    <span className="fluido-radio" aria-hidden="true"></span>
                    <span className="fluido-formule-texte">{f.label}</span>
                    <span className="fluido-formule-valeur">{decimal(f.calc(poidsKg).toFixed(1))}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* ═══ AJOUTER AU DÉBIT ═════════════════════════ */}
            <section className="fluido-section">
              <h2 className="fluido-section-entete">{t('Ajouter au débit')}</h2>
              <div className="fluido-chips">
                <button
                  type="button"
                  className={`fluido-chip ${deshyActive ? 'actif' : ''}`}
                  onClick={() => setDeshyActive(a => !a)}
                  aria-pressed={deshyActive}
                >
                  {deshyActive
                    ? <>{t('Déshydratation')}{pourcentDeshy > 0 ? ` ${fmt(pourcentDeshy)} %` : ''} <i className="ti ti-x" aria-hidden="true"></i></>
                    : <><i className="ti ti-plus" aria-hidden="true"></i>{t('Déshydratation')}</>}
                </button>
                <button
                  type="button"
                  className={`fluido-chip ${pertesActive ? 'actif' : ''}`}
                  onClick={() => setPertesActive(a => !a)}
                  aria-pressed={pertesActive}
                >
                  {pertesActive
                    ? <>{t('Pertes')}{pertes > 0 ? ` ${fmt(pertes, 0)} ml` : ''} <i className="ti ti-x" aria-hidden="true"></i></>
                    : <><i className="ti ti-plus" aria-hidden="true"></i>{t('Pertes en cours')}</>}
                </button>
              </div>

              {deshyActive && (
                <div className="fluido-carte fluido-ajout">
                  <div className="fluido-bloc-titre">{t('Déshydratation')}</div>
                  <div className="fluido-valeurs">
                    {VALEURS_DESHY.map(v => (
                      <button
                        key={v}
                        className={`fluido-valeur-btn ${deshyChoix === v ? 'actif' : ''}`}
                        onClick={() => setDeshyChoix(v)}
                      >
                        {v} %
                      </button>
                    ))}
                    <button
                      className={`fluido-valeur-btn ${deshyChoix === 'autre' ? 'actif' : ''}`}
                      onClick={() => setDeshyChoix('autre')}
                    >
                      {t('Autre')}
                    </button>
                  </div>

                  {deshyChoix === 'autre' && (
                    <div className="champ-input fluido-champ-compact">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={deshyAutre}
                        onChange={e => setDeshyAutre(e.target.value.replace(',', '.'))}
                        placeholder="0"
                        aria-label={t('Pourcentage de déshydratation')}
                      />
                      <span className="unite-fixe">%</span>
                    </div>
                  )}

                  {rangeeActive && (
                    <p className="fluido-signes">{rangeeActive.resume}</p>
                  )}

                  {deficitFluide > 0 && (
                    <p className="range-hint">{t('Déficit en fluide :')} <strong>{fmt(deficitFluide, 0)} ml</strong></p>
                  )}

                  <button className="fluido-lien" onClick={() => setPopupDeshy(true)}>
                    {t('Voir le tableau complet')}
                  </button>
                </div>
              )}

              {pertesActive && (
                <div className="fluido-carte fluido-ajout">
                  <div className="fluido-bloc-titre">{t('Pertes en cours')}</div>
                  <div className="champ-input fluido-champ-compact">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={pertesValeur}
                      onChange={e => setPertesValeur(e.target.value.replace(',', '.'))}
                      placeholder="0"
                      aria-label={t('Volume des pertes en cours')}
                    />
                    <span className="unite-fixe">ml</span>
                  </div>
                  <p className="fluido-aide">{t('Volume estimé à remplacer sur la durée de correction.')}</p>
                </div>
              )}

              {aRemplacer && (
                <div className="fluido-carte fluido-ajout">
                  <div className="fluido-bloc-titre">{t('Remplacer le déficit sur')}</div>
                  <div className="fluido-valeurs">
                    {DUREES.map(h => (
                      <button
                        key={h}
                        className={`fluido-valeur-btn ${duree === h ? 'actif' : ''}`}
                        onClick={() => setDuree(h)}
                      >
                        {h} h
                      </button>
                    ))}
                  </div>
                  <div className="champ-input fluido-champ-compact">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={duree}
                      onChange={e => setDuree(Math.max(0, parseFloat(e.target.value.replace(',', '.')) || 0))}
                      aria-label={t('Durée de correction en heures')}
                    />
                    <span className="unite-fixe">h</span>
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {/* ═══ AVEC CE DÉBIT : GOUTTES, CRI ═════════════════ */}
        <section className="fluido-section">
          {debitHoraire > 0 && <h2 className="fluido-section-entete">{t('Avec ce débit')}</h2>}

          <div className={`fluido-carte fluido-outil${gouttesOuvert ? ' ouvert' : ''}`}>
            <button type="button" className="fluido-outil-entete" onClick={() => setGouttesOuvert(o => !o)} aria-expanded={gouttesOuvert}>
              <span className="fluido-outil-icone" aria-hidden="true"><i className="ti ti-droplet"></i></span>
              <span className="fluido-outil-titre">{t('Convertir en gouttes par minute')}</span>
              <i className={`ti ti-chevron-${gouttesOuvert ? 'up' : 'down'} fluido-outil-chevron`} aria-hidden="true"></i>
            </button>

            {gouttesOuvert && (
              <div className="fluido-outil-contenu">
              {/* Débit et facteur côte à côte ; les aides dessous, sur toute la largeur. */}
              <div className="fluido-gtts-grille">
                <div className="fluido-gtts-col">
                  <label htmlFor="fluido-debit-gtts" className="fluido-gtts-etiquette">{t('Débit utilisé')}</label>
                  <div className="fluido-gtts-champ">
                    <input
                      id="fluido-debit-gtts"
                      type="text"
                      inputMode="decimal"
                      value={debitSaisi !== '' ? debitSaisi : (debitHoraire > 0 ? fmt(debitHoraire) : '')}
                      onChange={e => setDebitSaisi(e.target.value.replace(',', '.'))}
                      placeholder="0"
                    />
                    <span>ml/h</span>
                  </div>
                </div>
                <div className="fluido-gtts-col">
                  <span id="fluido-facteur" className="fluido-gtts-etiquette">{t('Facteur du perfuseur')}</span>
                  <div className="fluido-facteurs" role="radiogroup" aria-labelledby="fluido-facteur">
                    {[10, 15, 20, 60].map(f => (
                      <button
                        key={f}
                        type="button"
                        role="radio"
                        aria-checked={facteurGtts === f}
                        aria-label={`${f} gtt/ml`}
                        className={facteurGtts === f ? 'actif' : ''}
                        onClick={() => setFacteurManuel(f)}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="fluido-gtts-aides">
                {debitSaisi === '' && debitHoraire > 0 && (
                  <p className="fluido-aide">{t('Repris du calcul ci-dessus.')}</p>
                )}
                {debitSaisi !== '' && debitHoraire > 0 && (
                  <button className="fluido-lien" onClick={() => setDebitSaisi('')}>
                    {t('Rétablir le débit calculé ({d} ml/h)', { d: fmt(debitHoraire) })}
                  </button>
                )}
                <p className="fluido-aide">
                  {debitPourGtts > 0 && debitPourGtts < 100
                    ? t('Débit sous 100 ml/h, microgoutteur recommandé (60 gtt/ml).')
                    : debitPourGtts >= 100
                    ? t('Débit de 100 ml/h ou plus, macrogoutteur recommandé (10 ou 15 gtt/ml).')
                    : t('Microgoutteur (60 gtt/ml) sous 100 ml/h, macrogoutteur (10 ou 15 gtt/ml) au-delà.')}
                </p>
                {facteurManuel !== null && facteurManuel !== facteurAuto && (
                  <button className="fluido-lien" onClick={() => setFacteurManuel(null)}>
                    {t('Rétablir le facteur recommandé ({f} gtt/ml)', { f: facteurAuto })}
                  </button>
                )}
              </div>

              {gttsParMin > 0 && (
                <div className="resultat-card">
                  <div className="resultat-ligne">
                    <span>{t('Gouttes par minute')}</span>
                    <strong>{fmt(gttsParMin)} gtt/min</strong>
                  </div>
                  <div className="resultat-ligne" style={{ alignItems: 'center' }}>
                    <span>{t('Rythme des gouttes')}</span>
                    {gttsParMin > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ChambreGouttes gttsParMin={gttsParMin} sonActif={sonActif} />
                        <button
                          onClick={() => setSonActif(v => !v)}
                          style={{
                            background: 'none', border: 'none', cursor: 'pointer',
                            padding: '8px 10px', borderRadius: 8, lineHeight: 1,
                            color: sonActif ? 'var(--primary)' : 'var(--text-hint)',
                            fontSize: 26,
                          }}
                          title={sonActif ? t('Désactiver le son') : t('Activer le son')}
                        >
                          <i className={`ti ${sonActif ? 'ti-volume' : 'ti-volume-off'}`}></i>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              </div>
            )}
          </div>

          {debitHoraire > 0 && (
            <button
              type="button"
              className="fluido-carte fluido-outil-entete fluido-outil--lien"
              onClick={() => navigate('/calculateurs/cri', {
                state: { debit: Math.round(debitHoraire * 100) / 100, poidsKg, espece },
              })}
            >
              <span className="fluido-outil-icone" aria-hidden="true"><i className="ti ti-vaccine"></i></span>
              <span className="fluido-outil-titre">{t('Calculer une médication en CRI')}</span>
              <i className="ti ti-chevron-right fluido-outil-chevron" aria-hidden="true"></i>
            </button>
          )}
        </section>

        <div className="calc-avertissement fluido-avertissement">
          <i className="ti ti-info-circle" aria-hidden="true"></i>
          <span>{t('Valide toujours le dosage avec le vétérinaire responsable avant d\'administrer. Ce calculateur est un outil d\'aide ; ton jugement clinique prime en tout temps.')}</span>
        </div>

      </div>

      {/* ═══ BARRE DE RÉSULTAT COLLANTE ═══════════════════ */}
      {debitHoraire > 0 && (
        <button className="fluido-barre" onClick={() => setDetailOuvert(true)}>
          <span className="fluido-barre-textes">
            <span className="fluido-barre-etiquette">{t('Débit total')}</span>
            <span className="fluido-barre-valeur">
              {fmt(debitHoraire)} ml/h
              {aRemplacer && <span className="fluido-barre-detail">{t('pendant {d} h', { d: duree })}</span>}
            </span>
          </span>
          {/* Le mot dit qu'un appui ouvre le détail du calcul ; la flèche seule passait inaperçue. */}
          <span className="fluido-barre-ouvrir">
            {t('Détails')}
            <i className="ti ti-chevron-up" aria-hidden="true"></i>
          </span>
        </button>
      )}

      {/* ═══ PANNEAU DE DÉTAIL ════════════════════════════ */}
      {detailOuvert && (
        <div className="fluido-sheet-overlay" onClick={() => setDetailOuvert(false)}>
          <div className="fluido-sheet" onClick={e => e.stopPropagation()}>
            <div className="fluido-sheet-poignee"></div>

            <div className="popup-header">
              <span>{t('Détail du calcul')}</span>
              <button className="popup-close" onClick={() => setDetailOuvert(false)}>✕</button>
            </div>

            <div className="resultat-card">
              <div className="resultat-ligne">
                <span>{t('Entretien ({formule})', { formule: t(formuleActive.court) })}</span>
                <strong>{fmt(maintenance)} ml/h</strong>
              </div>
              {deficitFluide > 0 && (
                <div className="resultat-ligne">
                  <span>{t('Déficit {pct} %', { pct: fmt(pourcentDeshy) })}</span>
                  <strong>{fmt(deficitFluide, 0)} ml</strong>
                </div>
              )}
              {pertes > 0 && (
                <div className="resultat-ligne">
                  <span>{t('Pertes en cours')}</span>
                  <strong>{fmt(pertes, 0)} ml</strong>
                </div>
              )}
              {aRemplacer && (
                <div className="resultat-ligne">
                  <span>{t('Remplacement sur {duree} h', { duree })}</span>
                  <strong>{fmt(debitRemplacement)} ml/h</strong>
                </div>
              )}
              <div className="resultat-ligne">
                <span>{t('Débit total')}</span>
                <strong>{fmt(debitHoraire)} ml/h</strong>
              </div>
              {aRemplacer && (
                <div className="resultat-ligne">
                  <span>{t('Volume sur {duree} h', { duree })}</span>
                  <strong>{fmt(debitHoraire * duree, 0)} ml</strong>
                </div>
              )}
            </div>

            <div className="resultat-card">
              <div className="resultat-ligne">
                <span>{t('Gouttes ({f} gtt/ml)', { f: facteurGtts })}</span>
                <strong>{fmt(gttsParMin)} gtt/min</strong>
              </div>
              <div className="resultat-ligne">
                <span>{t('Aux 15 secondes')}</span>
                <strong>{fmt(gttsPar15Sec)} gtt/15 s</strong>
              </div>
              <button
                className="fluido-lien"
                onClick={() => { setDetailOuvert(false); setGouttesOuvert(true) }}
              >
                {t('Ajuster le débit ou le facteur')}
              </button>
            </div>

            <div className="resultat-card">
              <div className="fluido-bloc-titre">{t('Sac de fluide')}</div>
              <div className="fluido-valeurs">
                {VOLUMES_SAC.map(v => (
                  <button
                    key={v}
                    className={`fluido-valeur-btn ${volumeSac === v ? 'actif' : ''}`}
                    onClick={() => setVolumeSac(v)}
                  >
                    {v} ml
                  </button>
                ))}
              </div>
              {dureeSac > 0 && (
                <div className="resultat-ligne">
                  <span>{t('Durée du sac')}</span>
                  <strong>{fmt(dureeSac)} h</strong>
                </div>
              )}
            </div>

            <button className="fluido-btn-copier" onClick={copierResultat}>
              {copie ? t('Copié') : t('Copier le résultat')}
            </button>
          </div>
        </div>
      )}

      {/* ═══ BANDEAU D'ANNULATION ═════════════════════════ */}
      {annulation && (
        <div className="fluido-bandeau">
          <span>{t('Calcul réinitialisé')}</span>
          <button onClick={annulerReinitialisation}>{t('Annuler')}</button>
        </div>
      )}

      {/* ═══ POPUP TABLEAU DÉSHYDRATATION ═════════════════ */}
      {popupDeshy && (
        <div className="popup-overlay" onClick={() => setPopupDeshy(false)}>
          <div className="popup-card popup-large" onClick={e => e.stopPropagation()}>
            <div className="popup-header">
              <span>{t('Évaluation de l\'hydratation')}</span>
              <button className="popup-close" onClick={() => setPopupDeshy(false)}>✕</button>
            </div>
            <div className="fluido-tableau">
              <div className="fluido-tableau-header">
                <span>{t('Degré de déshydratation')}</span>
                <span>{t('Signes cliniques')}</span>
              </div>
              {TABLEAU_DESHYDRATATION.map((row, i) => (
                <div key={i} className="fluido-tableau-row">
                  <span className="fluido-tableau-degre">{row.degre}</span>
                  <span className="fluido-tableau-signes">{row.signes}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
