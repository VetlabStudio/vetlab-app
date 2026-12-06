import { useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { t, decimal } from '../lib/i18n'
import BarreResultat from '../components/BarreResultat'

/* Dilution : C1 × V1 = C2 × V2.
   Une concentration se donne en mg/mL ou en % (1 % = 10 mg/mL, soit
   1 g/100 mL). Les calculs se font en mg/mL ; le détail du calcul
   s'affiche dans l'unité de la concentration initiale. */

const MODES = [
  { id: 'concentration', label: t('Nouvelle concentration'), formule: <>C<sub>2</sub> = C<sub>1</sub> × V<sub>1</sub> ÷ V<sub>2</sub></> },
  { id: 'diluant',       label: t('Volume de diluant'),      formule: <>{t('Diluant')} = C<sub>1</sub> × V<sub>1</sub> ÷ C<sub>2</sub> − V<sub>1</sub></> },
  { id: 'volume',        label: t('Volume de départ'),       formule: <>V<sub>1</sub> = C<sub>2</sub> × V<sub>2</sub> ÷ C<sub>1</sub></> },
]

const UNITES = ['mg/mL', '%']

// Nombre affiché : jusqu'à 3 décimales, sans zéros inutiles.
function fmt(valeur) {
  if (valeur == null || !isFinite(valeur)) return ''
  return decimal(String(Math.round(valeur * 1000) / 1000))
}

const lireNombre = texte => {
  const n = parseFloat(texte)
  return n > 0 ? n : null
}
const enMgMl = (valeur, unite) => (valeur == null ? null : unite === '%' ? valeur * 10 : valeur)
const depuisMgMl = (valeur, unite) => (unite === '%' ? valeur / 10 : valeur)

// « Réinitialiser » va dans l'en-tête de l'app, à droite du titre.
const sansAbonnement = () => () => {}
const lireEntete = () => document.querySelector('.header')

function ChoixUnite({ valeur, onChange, etiquette }) {
  return (
    <div className="fluido-unites" role="radiogroup" aria-label={etiquette}>
      {UNITES.map(u => (
        <button
          key={u}
          type="button"
          role="radio"
          aria-checked={valeur === u}
          className={valeur === u ? 'actif' : ''}
          onClick={() => onChange(u)}
        >
          {u}
        </button>
      ))}
    </div>
  )
}

function Champ({ id, code, label, valeur, onChange, placeholder, unite, court }) {
  return (
    <div className="outil-ligne">
      <label htmlFor={id} className="dil-etiquette">
        <span className="dil-code">{code}</span>
        {label}
      </label>
      <div className={`fluido-poids-champ ${court ? 'outil-champ--court' : ''}`}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={valeur}
          onChange={e => onChange(e.target.value.replace(',', '.'))}
          placeholder={placeholder}
        />
        {unite}
      </div>
    </div>
  )
}

export default function Dilution() {
  const [mode, setMode] = useState('concentration')
  const [uniteC1, setUniteC1] = useState('mg/mL')
  const [uniteC2, setUniteC2] = useState('mg/mL')
  const [c1, setC1] = useState('')
  const [v1, setV1] = useState('')
  const [c2, setC2] = useState('')
  const [v2, setV2] = useState('')
  const entete = useSyncExternalStore(sansAbonnement, lireEntete, () => null)
  const refResultat = useRef(null)

  const C1 = enMgMl(lireNombre(c1), uniteC1)
  const C2 = enMgMl(lireNombre(c2), uniteC2)
  const V1 = lireNombre(v1)
  const V2 = lireNombre(v2)
  // Valeurs telles qu'écrites dans le détail du calcul, dans l'unité de C1.
  const dansUniteC1 = mgMl => fmt(depuisMgMl(mgMl, uniteC1))

  /* Résultat du mode choisi.
     principal : la valeur en gros ; calcul : le détail ; lignes : le reste. */
  let resultat = null
  let erreur = null
  if (mode === 'concentration' && C1 && V1 && V2) {
    if (V2 < V1) erreur = t('Le volume final doit être plus grand que le volume initial.')
    else {
      const c2MgMl = (C1 * V1) / V2
      resultat = {
        titre: t('Nouvelle concentration (C2)'),
        valeur: fmt(depuisMgMl(c2MgMl, uniteC2)),
        unite: uniteC2,
        choixUnite: true,
        calcul: `${dansUniteC1(C1)} × ${fmt(V1)} ÷ ${fmt(V2)} = ${dansUniteC1(c2MgMl)} ${uniteC1}`,
        lignes: [[t('Diluant à ajouter'), `${fmt(V2 - V1)} mL`]],
      }
    }
  } else if (mode === 'diluant' && C1 && V1 && C2) {
    if (C2 > C1) erreur = t('La concentration finale doit être plus faible que la concentration initiale.')
    else {
      const v2Calc = (C1 * V1) / C2
      resultat = {
        titre: t('Diluant à ajouter'),
        valeur: fmt(v2Calc - V1),
        unite: 'mL',
        calcul: `${dansUniteC1(C1)} × ${fmt(V1)} ÷ ${dansUniteC1(C2)} − ${fmt(V1)} = ${fmt(v2Calc - V1)} mL`,
        lignes: [[t('Volume final (V2)'), `${fmt(v2Calc)} mL`]],
      }
    }
  } else if (mode === 'volume' && C1 && C2 && V2) {
    if (C2 > C1) erreur = t('La concentration finale doit être plus faible que la concentration initiale.')
    else {
      const v1Calc = (C2 * V2) / C1
      resultat = {
        titre: t('Volume de départ (V1)'),
        valeur: fmt(v1Calc),
        unite: 'mL',
        calcul: `${dansUniteC1(C2)} × ${fmt(V2)} ÷ ${dansUniteC1(C1)} = ${fmt(v1Calc)} mL`,
        lignes: [[t('Diluant à ajouter'), `${fmt(V2 - v1Calc)} mL`]],
      }
    }
  }

  const aDesDonnees = [c1, v1, c2, v2].some(v => v !== '')
  function reinitialiser() {
    setC1(''); setV1(''); setC2(''); setV2('')
  }

  const modeActif = MODES.find(m => m.id === mode)
  const champC1 = (
    <Champ
      id="dil-c1" code="C1" label={t('Concentration initiale')} valeur={c1} onChange={setC1} placeholder={t('Ex: 10')}
      unite={<ChoixUnite valeur={uniteC1} onChange={setUniteC1} etiquette={t('Unité de la concentration initiale')} />}
    />
  )
  const champC2 = (
    <Champ
      id="dil-c2" code="C2" label={t('Concentration finale')} valeur={c2} onChange={setC2} placeholder={t('Ex: 1')}
      unite={<ChoixUnite valeur={uniteC2} onChange={setUniteC2} etiquette={t('Unité de la concentration finale')} />}
    />
  )
  const champV1 = <Champ id="dil-v1" code="V1" label={t('Volume initial')} valeur={v1} onChange={setV1} placeholder={t('Ex: 5')} court unite={<span className="outil-unite">mL</span>} />
  const champV2 = <Champ id="dil-v2" code="V2" label={t('Volume final')} valeur={v2} onChange={setV2} placeholder={t('Ex: 50')} court unite={<span className="outil-unite">mL</span>} />

  return (
    <div className="page-calculateurs outil-page dil-page">
      <div className="outil">

        {entete && createPortal(
          <button type="button" className="fluido-reset" onClick={reinitialiser} disabled={!aDesDonnees} aria-label={t('Réinitialiser le calcul')}>
            <i className="ti ti-refresh" aria-hidden="true"></i>
            {t('Réinitialiser')}
          </button>,
          entete,
        )}

        {/* ─── JE CHERCHE ─── */}
        <section className="outil-section" aria-labelledby="dil-cherche">
          <h2 id="dil-cherche" className="fluido-section-entete">{t('Je cherche')}</h2>
          <div className="dil-modes" role="radiogroup" aria-labelledby="dil-cherche">
            {MODES.map(m => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                className={mode === m.id ? 'actif' : ''}
                onClick={() => setMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="dil-formule">
            <span>{modeActif.formule}</span>
            <i className="ti ti-math-function" aria-hidden="true"></i>
          </div>
        </section>

        {/* ─── DONNÉES ─── */}
        <section className="outil-section" aria-labelledby="dil-donnees">
          <h2 id="dil-donnees" className="fluido-section-entete">{t('Données')}</h2>
          <div className="fluido-carte outil-carte">
            {champC1}
            {mode === 'concentration' && <>{champV1}{champV2}</>}
            {mode === 'diluant' && <>{champV1}{champC2}</>}
            {mode === 'volume' && <>{champC2}{champV2}</>}
          </div>
        </section>

        {erreur && <p className="outil-alerte"><i className="ti ti-alert-triangle" aria-hidden="true"></i>{erreur}</p>}

        {/* ─── RÉSULTAT ─── */}
        {resultat && (
          <section className="outil-section" aria-labelledby="dil-resultat">
            <h2 id="dil-resultat" className="fluido-section-entete">{t('Résultat')}</h2>
            <div className="fluido-carte outil-resultat" ref={refResultat} aria-live="polite">
              <div className="outil-resultat-entete">
                <span className="fluido-etiquette">{resultat.titre}</span>
                {resultat.choixUnite && <ChoixUnite valeur={uniteC2} onChange={setUniteC2} etiquette={t('Unité du résultat')} />}
              </div>
              <strong className="fluido-entretien-valeur">{resultat.valeur} <span>{resultat.unite}</span></strong>
              <p className="outil-note">{resultat.calcul}</p>
              {resultat.lignes.map(([nom, valeur]) => (
                <div key={nom} className="outil-detail">
                  <span>{nom}</span>
                  <b>{valeur}</b>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="calc-avertissement">
          <i className="ti ti-info-circle" aria-hidden="true"></i>
          <span>{t('Valide toujours tes calculs avec le vétérinaire responsable avant de préparer une solution.')}</span>
        </div>
      </div>

      <BarreResultat cible={refResultat} etiquette={resultat?.titre} valeur={resultat ? `${resultat.valeur} ${resultat.unite}` : null} />
    </div>
  )
}
