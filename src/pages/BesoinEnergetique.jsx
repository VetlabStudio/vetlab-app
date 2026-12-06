import { useState, useMemo, useRef } from 'react'
import { t, enAnglais, decimal } from '../lib/i18n'
import SelecteurEspece from '../components/SelecteurEspece'
import BarreResultat from '../components/BarreResultat'

function arrondir(val, decimales = 1) {
  return Math.round(val * Math.pow(10, decimales)) / Math.pow(10, decimales)
}

function labelFacteur(f) {
  const suffixe = f.plus ? '+' : ''
  return f.facteurMax
    ? `× ${f.facteurMin} – ${f.facteurMax}${suffixe}`
    : `× ${f.facteurMin}`
}

const REPAS = [1, 2, 3, 4]

const FACTEURS = {
  chat: [
    { id: 'castre',      label: t('Adulte castré / stérilisé'),          facteurMin: 1.2, facteurMax: 1.4 },
    { id: 'intact',      label: t('Adulte entier'),                      facteurMin: 1.4, facteurMax: 1.6 },
    { id: 'inactif',     label: t('Inactif / prédisposé à l\'obésité'),   facteurMin: 1.0, facteurMax: null },
    { id: 'perte_poids', label: t('Perte de poids'),                     facteurMin: 0.8, facteurMax: null },
    { id: 'gestation',   label: t('Gestation'),                          facteurMin: 1.6, facteurMax: 2.0 },
    { id: 'lactation',   label: t('Lactation'),                          facteurMin: 2.0, facteurMax: 6.0 },
    { id: 'croissance',  label: t('Croissance (chaton)'),                 facteurMin: 2.5, facteurMax: null },
  ],
  chien: [
    { id: 'castre',           label: t('Adulte castré / stérilisé'),        facteurMin: 1.4, facteurMax: 1.6 },
    { id: 'intact',           label: t('Adulte entier'),                    facteurMin: 1.6, facteurMax: 1.8 },
    { id: 'inactif',          label: t('Inactif / prédisposé à l\'obésité'), facteurMin: 1.0, facteurMax: 1.2 },
    { id: 'perte_poids',      label: t('Perte de poids'),                   facteurMin: 1.0, facteurMax: null },
    { id: 'gestation',        label: t('Gestation (21 derniers jours)'),    facteurMin: 3.0, facteurMax: null },
    { id: 'lactation',        label: t('Lactation'),                        facteurMin: 3.0, facteurMax: 6.0, plus: true },
    { id: 'croissance_jeune', label: t('Croissance (< 4 mois)'),            facteurMin: 3.0, facteurMax: null },
    { id: 'croissance_age',   label: t('Croissance (≥ 4 mois)'),            facteurMin: 2.0, facteurMax: null },
    { id: 'travail_leger',    label: t('Travail léger'),                    facteurMin: 1.6, facteurMax: 2.0 },
    { id: 'travail_modere',   label: t('Travail modéré'),                   facteurMin: 2.0, facteurMax: 5.0 },
    { id: 'travail_lourd',    label: t('Travail lourd'),                    facteurMin: 5.0, facteurMax: 11.0 },
  ],
}

export default function BesoinEnergetique() {
  const [espece, setEspece] = useState('chien')
  const [poids, setPoids] = useState('')
  const [unitePoids, setUnitePoids] = useState('kg')
  const [conditionId, setConditionId] = useState('castre')
  const [uniteNourriture, setUniteNourriture] = useState('kg')
  const [kcalNourriture, setKcalNourriture] = useState('')
  const [facteurPerso, setFacteurPerso] = useState(false)
  const [facteurCustom, setFacteurCustom] = useState('')
  const [nbRepas, setNbRepas] = useState(2)

  const [demarcheOuverte, setDemarcheOuverte] = useState(false)
  // Carte du résultat, rappelée en bas tant qu'elle n'est pas à l'écran.
  const refResultat = useRef(null)

  // ─── CALCULS ─────────────────────────────────────────

  const poidsKg = useMemo(() => {
    const p = parseFloat(poids)
    if (!p || p <= 0) return 0
    return unitePoids === 'lb' ? arrondir(p / 2.205, 3) : p
  }, [poids, unitePoids])

  /* BEE arrondi à l'unité : la chaîne BEE → BEQ reste vérifiable
     à la main par les étudiants, sans décimales fantômes. */
  const bee = useMemo(() => {
    if (!poidsKg) return 0
    return Math.round((30 * poidsKg) + 70)
  }, [poidsKg])

  const facteurs = FACTEURS[espece]

  const conditionSelectionnee = useMemo(
    () => facteurs.find(f => f.id === conditionId) || facteurs[0],
    [facteurs, conditionId]
  )

  const facteurActif = useMemo(() => {
    if (facteurPerso) {
      const custom = parseFloat(facteurCustom)
      return custom > 0 ? { facteurMin: custom, facteurMax: null, plus: false } : null
    }
    return conditionSelectionnee
  }, [facteurPerso, facteurCustom, conditionSelectionnee])

  const beqMin = useMemo(() => {
    if (!bee || !facteurActif?.facteurMin) return null
    return Math.round(bee * facteurActif.facteurMin)
  }, [bee, facteurActif])

  const beqMax = useMemo(() => {
    if (!bee || !facteurActif?.facteurMax) return null
    return Math.round(bee * facteurActif.facteurMax)
  }, [bee, facteurActif])

  const portion = useMemo(() => {
    const k = parseFloat(kcalNourriture)
    if (!k || k <= 0 || !beqMin) return null
    if (uniteNourriture === 'kg') {
      return {
        type: 'g',
        min: Math.round(beqMin / k * 1000),
        max: beqMax ? Math.round(beqMax / k * 1000) : null,
      }
    }
    return {
      type: 'tasse',
      min: arrondir(beqMin / k, 2),
      max: beqMax ? arrondir(beqMax / k, 2) : null,
    }
  }, [beqMin, beqMax, kcalNourriture, uniteNourriture])

  const parRepas = useMemo(() => {
    if (!portion) return null
    const diviser = v => portion.type === 'g' ? Math.round(v / nbRepas) : arrondir(v / nbRepas, 2)
    return { min: diviser(portion.min), max: portion.max ? diviser(portion.max) : null }
  }, [portion, nbRepas])

  // ─── TEXTES ──────────────────────────────────────────

  const suffixePlus = facteurActif?.plus ? '+' : ''

  const beqValeur = beqMin
    ? (beqMax ? `${beqMin} – ${beqMax}${suffixePlus}` : `${beqMin}${suffixePlus}`)
    : null

  const traceFacteur = facteurPerso
    ? t('Facteur personnalisé · {bee} × {facteur}', { bee, facteur: parseFloat(facteurCustom) })
    : `${conditionSelectionnee.label} · ${bee} ${labelFacteur(conditionSelectionnee)}`

  function uniteJour(p, valeur) {
    if (p.type === 'g') return t('g/jour')
    return valeur <= 1 ? t('tasse/jour') : t('tasses/jour')
  }

  function uniteRepas(p, valeur) {
    if (p.type === 'g') return 'g'
    return valeur <= 1 ? t('tasse') : t('tasses')
  }

  const portionValeur = portion
    ? (portion.max ? `${portion.min} – ${portion.max}` : `${portion.min}`)
    : null
  const portionUnite = portion ? uniteJour(portion, portion.max ?? portion.min) : null

  const repasTexte = parRepas
    ? `${parRepas.max ? `${parRepas.min} – ${parRepas.max}` : parRepas.min} ${uniteRepas(portion, parRepas.max ?? parRepas.min)}`
    : null

  const barre = useMemo(() => {
    if (portionValeur) return { cle: t('Quantité à donner'), valeur: `${portionValeur} ${portionUnite}` }
    if (beqValeur) return { cle: t('BEQ estimé'), valeur: `${beqValeur} ${t('kcal/jour')}` }
    if (bee > 0) return { cle: t('Besoin d\'entretien'), valeur: `${bee} ${t('kcal/jour')}` }
    return null
  }, [portionValeur, portionUnite, beqValeur, bee])

  // ─── ACTIONS ─────────────────────────────────────────

  function handleEspece(e) {
    setEspece(e)
    setConditionId(prev => FACTEURS[e].some(f => f.id === prev) ? prev : FACTEURS[e][0].id)
  }

  function activerFacteurPerso() {
    setFacteurPerso(true)
    setFacteurCustom('')
  }

  function retourAuTableau() {
    setFacteurPerso(false)
    setFacteurCustom('')
  }

  function changerUnitePoids(unite) {
    if (unite === unitePoids) return
    const v = parseFloat(poids)
    if (v > 0) setPoids(String(unite === 'kg' ? arrondir(v / 2.205, 2) : arrondir(v * 2.205, 1)))
    setUnitePoids(unite)
  }

  const horsPlagePoids = bee > 0 && (poidsKg < 2 || poidsKg > 45)

  return (
    <div className="page-calculateurs outil-page">
      <div className="outil">

        {/* ─── PATIENT ────────────────────────── */}
        <div className="fluido-carte outil-carte">
          <div className="outil-ligne">
            <span className="outil-etiquette">{t('Espèce')}</span>
            <div className="fluido-espece">
              <SelecteurEspece valeur={espece} onChange={handleEspece} />
            </div>
          </div>
          <div className="outil-ligne">
            <label htmlFor="be-poids">{t('Poids du patient')}</label>
            <div className="fluido-poids-champ outil-champ--court">
              <input
                id="be-poids"
                type="text"
                inputMode="decimal"
                value={poids}
                onChange={e => setPoids(e.target.value.replace(',', '.'))}
                placeholder={t('Poids')}
              />
              <div className="fluido-unites" role="radiogroup" aria-label={t('Unité de poids')}>
                {['kg', 'lb'].map(u => (
                  <button key={u} type="button" role="radio" aria-checked={unitePoids === u}
                    className={unitePoids === u ? 'actif' : ''} onClick={() => changerUnitePoids(u)}>
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {bee > 0 && (
            <p className="outil-sous">{t('BEE : {n} kcal/jour', { n: bee })}</p>
          )}
        </div>

        {/* ─── CONDITION ──────────────────────── */}
        <section className="outil-section" aria-labelledby="be-condition">
          <h2 id="be-condition" className="fluido-section-entete">{t('Condition / stade de vie')}</h2>
          <div className="fluido-carte outil-carte">
            {!facteurPerso ? (
              <>
                <select
                  className="outil-select"
                  value={conditionId}
                  onChange={e => setConditionId(e.target.value)}
                  aria-labelledby="be-condition"
                >
                  {facteurs.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.label} ({labelFacteur(f)})
                    </option>
                  ))}
                </select>
                <button type="button" className="outil-ajout" onClick={activerFacteurPerso}>
                  <i className="ti ti-math-function" aria-hidden="true"></i>
                  {t('Utiliser un facteur personnalisé')}
                </button>
              </>
            ) : (
              <>
                <div className="outil-ligne">
                  <label htmlFor="be-facteur">{t('Facteur')}</label>
                  <div className="fluido-poids-champ outil-champ--court">
                    <input
                      id="be-facteur"
                      type="text"
                      inputMode="decimal"
                      value={facteurCustom}
                      onChange={e => setFacteurCustom(e.target.value.replace(',', '.'))}
                      placeholder="Ex : 1.8"
                      autoFocus
                    />
                    <span className="outil-unite">{t('× BEE')}</span>
                  </div>
                </div>
                <button type="button" className="outil-ajout" onClick={retourAuTableau}>
                  <i className="ti ti-arrow-back-up" aria-hidden="true"></i>
                  {t('Revenir aux facteurs du tableau')}
                </button>
              </>
            )}
          </div>
        </section>

        {/* ─── ALIMENT ────────────────────────── */}
        <section className="outil-section" aria-labelledby="be-aliment">
          <h2 id="be-aliment" className="fluido-section-entete">{t('Aliment (optionnel)')}</h2>
          <div className="fluido-carte outil-carte">
            <div className="outil-ligne">
              <label htmlFor="be-kcal">{t('Densité calorique')}</label>
              <div className="fluido-poids-champ">
                <input
                  id="be-kcal"
                  type="text"
                  inputMode="decimal"
                  value={kcalNourriture}
                  onChange={e => setKcalNourriture(e.target.value.replace(',', '.'))}
                  placeholder={uniteNourriture === 'kg' ? 'Ex: 3800' : 'Ex: 475'}
                />
                <div className="fluido-unites" role="radiogroup" aria-label={t('Unité de la densité calorique')}>
                  <button type="button" role="radio" aria-checked={uniteNourriture === 'kg'}
                    className={uniteNourriture === 'kg' ? 'actif' : ''}
                    onClick={() => { setUniteNourriture('kg'); setKcalNourriture('') }}>kcal/kg</button>
                  <button type="button" role="radio" aria-checked={uniteNourriture === 'tasse'}
                    className={uniteNourriture === 'tasse' ? 'actif' : ''}
                    onClick={() => { setUniteNourriture('tasse'); setKcalNourriture('') }}>{t('/tasse')}</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── RÉSULTAT ───────────────────────── */}
        {beqValeur && (
          <section className="outil-section" aria-labelledby="be-resultat">
            <h2 id="be-resultat" className="fluido-section-entete">{t('Résultat')}</h2>
            <div className="fluido-carte outil-resultat" ref={refResultat} aria-live="polite">
              {portion ? (
                <>
                  <span className="fluido-etiquette">{t('Quantité à donner')}</span>
                  <strong className="fluido-entretien-valeur">{portionValeur} <span>{portionUnite}</span></strong>
                  <div className="outil-bloc">
                    <div className="fluido-valeurs" role="radiogroup" aria-label={t('Nombre de repas')}>
                      {REPAS.map(n => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={n === nbRepas}
                          className={`fluido-valeur-btn ${n === nbRepas ? 'actif' : ''}`}
                          onClick={() => setNbRepas(n)}
                        >
                          {enAnglais ? `${n} ${n > 1 ? 'meals' : 'meal'}` : `${n} repas`}
                        </button>
                      ))}
                    </div>
                    {nbRepas > 1 && repasTexte && (
                      <p className="outil-note">≈ {t('{q} par repas', { q: repasTexte })}</p>
                    )}
                  </div>
                  <div className="outil-detail">
                    <span>{t('BEQ, besoin quotidien estimé')}</span>
                    <b>{beqValeur} {t('kcal/jour')}</b>
                  </div>
                </>
              ) : (
                <>
                  <span className="fluido-etiquette">{t('BEQ, besoin quotidien estimé')}</span>
                  <strong className="fluido-entretien-valeur">{beqValeur} <span>{t('kcal/jour')}</span></strong>
                </>
              )}
              <div className="outil-detail">
                <span>{t('BEE, besoin énergétique d\'entretien')}</span>
                <b>{bee} {t('kcal/jour')}</b>
              </div>

              {/* La formule linéaire n'est fiable qu'entre 2 et 45 kg environ :
                  hors de cette plage, on montre aussi le résultat de la formule
                  exponentielle, sans remplacer le calcul. */}
              {horsPlagePoids && (
                <p className="outil-note" role="note">
                  <i className="ti ti-alert-triangle" aria-hidden="true"></i>{' '}
                  {t('Sous 2 kg ou au-dessus de 45 kg, la formule linéaire perd en précision.')}
                  {' '}{enAnglais ? 'With 70 × weight' : 'Avec 70 × poids'}<sup>{enAnglais ? '0.75' : '0,75'}</sup>{t(', le BEE serait d\'environ {n} kcal/jour.', { n: Math.round(70 * Math.pow(poidsKg, 0.75)) })}
                </p>
              )}
            </div>

            {/* Démarche de calcul, repliée */}
            <div className="demarche-card">
              <button type="button" className="demarche-header" onClick={() => setDemarcheOuverte(o => !o)} aria-expanded={demarcheOuverte}>
                <h2>{t('Démarche de calcul')}</h2>
                <i className={`ti ${demarcheOuverte ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true"></i>
              </button>
              {demarcheOuverte && (
                <div className="demarche-contenu">
                  {[
                    unitePoids === 'lb' && [t('Poids en kg'), `${decimal(parseFloat(poids))} lb ÷ 2,205 = ${decimal(arrondir(poidsKg, 2))} kg`],
                    [t('BEE, besoin énergétique d\'entretien'), `(30 × ${decimal(arrondir(poidsKg, 2))} kg) + 70 = ${bee} ${t('kcal/jour')}`],
                    [t('BEQ, besoin quotidien estimé'), `${traceFacteur} = ${beqValeur} ${t('kcal/jour')}`],
                    portion && [t('Quantité à donner'), uniteNourriture === 'kg'
                      ? `${beqValeur} ${t('kcal/jour')} ÷ ${decimal(parseFloat(kcalNourriture))} kcal/kg × 1000 = ${portionValeur} ${portionUnite}`
                      : `${beqValeur} ${t('kcal/jour')} ÷ ${decimal(parseFloat(kcalNourriture))} ${t('kcal/tasse')} = ${portionValeur} ${portionUnite}`],
                    portion && nbRepas > 1 && [t('Par repas'), `${portionValeur} ÷ ${nbRepas} = ${repasTexte}`],
                  ].filter(Boolean).map(([titre, calcul], i) => (
                    <div key={titre} className="demarche-etape">
                      <span className="demarche-num">{i + 1}</span>
                      <div>
                        <p className="demarche-titre">{titre}</p>
                        <p className="demarche-calcul">{calcul}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ─── AVERTISSEMENT ──────────────────── */}
        <div className="calc-avertissement">
          <i className="ti ti-alert-circle"></i>
          {t('Ces valeurs sont des estimations théoriques. Ajuster selon l\'évolution du poids corporel et de la condition corporelle (BCS).')}
        </div>

      </div>

      <BarreResultat cible={refResultat} etiquette={barre?.cle} valeur={beqValeur ? barre?.valeur : null} />
    </div>
  )
}
