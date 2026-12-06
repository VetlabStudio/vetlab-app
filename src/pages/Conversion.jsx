import { useState, useMemo } from 'react'
import { t, decimal } from '../lib/i18n'

function arrondir(val, decimales = 4) {
  if (!val || isNaN(val)) return ''
  return Math.round(val * Math.pow(10, decimales)) / Math.pow(10, decimales)
}

// ─── UNITÉS VOLUME ───────────────────────────────────────
const UNITES_VOLUME = [
  { id: 'ml',       label: 'ml',             facteur: 1 },
  { id: 'litre',    label: t('litre'),          facteur: 1000 },
  { id: 'oz',       label: t('oz liq.'),        facteur: 29.5735 },
  { id: 'tasse',    label: t('tasse'),          facteur: 236.588 },
  { id: 'pinte',    label: t('pinte'),          facteur: 946.353 },
  { id: 'gallon',   label: t('gallon'),         facteur: 3785.41 },
  { id: 'c_the',    label: t('c. à thé'),       facteur: 4.92892 },
  { id: 'c_soupe',  label: t('c. à soupe'),     facteur: 14.7868 },
]

// ─── UNITÉS MASSE ────────────────────────────────────────
const UNITES_MASSE = [
  { id: 'kg',   label: 'kg',   facteur: 1000000 },
  { id: 'g',    label: 'g',    facteur: 1000 },
  { id: 'mg',   label: 'mg',   facteur: 1 },
  { id: 'mcg',  label: 'mcg',  facteur: 0.001 },
  { id: 'lb',   label: 'lb',   facteur: 453592 },
  { id: 'oz',   label: 'oz',   facteur: 28349.5 },
]

// ─── UNITÉS MESURE ───────────────────────────────────────
const UNITES_MESURE = [
  { id: 'mm',    label: 'mm',    facteur: 1 },
  { id: 'cm',    label: 'cm',    facteur: 10 },
  { id: 'm',     label: 'm',     facteur: 1000 },
  { id: 'pouce', label: t('pouce'), facteur: 25.4 },
  { id: 'pied',  label: t('pied'),  facteur: 304.8 },
]

// ─── MODES ───────────────────────────────────────────────
const MODES = [
  { id: 'poids',       label: t('Poids'),        svg: '/icone-poids2.svg' },
  { id: 'temperature', label: t('Température'),  svg: '/icone-temperature.svg' },
  { id: 'volume',      label: t('Volume'),        svg: '/icone-volume.svg'},
  { id: 'mesure',      label: t('Mesures'),       svg: '/icone-mesures.svg' },
]

function convertir(valeur, uniteSource, uniteCible, unites) {
  const val = parseFloat(valeur)
  if (!val || isNaN(val)) return ''
  const source = unites.find(u => u.id === uniteSource)
  const cible = unites.find(u => u.id === uniteCible)
  if (!source || !cible) return ''
  return arrondir((val * source.facteur) / cible.facteur)
}

// Conversion d'une unité à l'autre, dans une carte : valeur, de, vers, résultat.
function CarteConversion({ id, titre, valeur, onValeur, de, onDe, vers, onVers, unites, placeholder }) {
  const resultat = convertir(valeur, de, vers, unites)
  const uniteVers = unites.find(u => u.id === vers)
  return (
    <section className="outil-section" aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} className="fluido-section-entete">{titre}</h2>
      <div className="fluido-carte outil-carte">
        <div className="outil-ligne">
          <label htmlFor={`${id}-valeur`}>{t('Valeur')}</label>
          <div className="fluido-poids-champ outil-champ--court">
            <input
              id={`${id}-valeur`}
              type="text"
              inputMode="decimal"
              value={valeur}
              onChange={e => onValeur(e.target.value.replace(',', '.'))}
              placeholder={placeholder}
            />
          </div>
        </div>
        <div className="outil-ligne">
          <label htmlFor={`${id}-de`}>{t('De')}</label>
          <select id={`${id}-de`} className="outil-select" value={de} onChange={e => onDe(e.target.value)}>
            {unites.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
        </div>
        <div className="outil-ligne">
          <label htmlFor={`${id}-vers`}>{t('Vers')}</label>
          <select id={`${id}-vers`} className="outil-select" value={vers} onChange={e => onVers(e.target.value)}>
            {unites.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
        </div>
        {resultat !== '' && (
          <div className="outil-detail" aria-live="polite">
            <span>{t('Résultat')}</span>
            <b>{decimal(resultat)} {uniteVers.label}</b>
          </div>
        )}
      </div>
    </section>
  )
}

export default function Conversion() {
  const [mode, setMode] = useState('poids')

  // ─── POIDS ──────────────────────────────────────
  const [poids, setPoids] = useState('')
  const [unitePoids, setUnitePoids] = useState('lb')

  const poidsKg = useMemo(() => {
    const p = parseFloat(poids)
    if (!p) return 0
    return unitePoids === 'lb' ? arrondir(p / 2.205, 3) : p
  }, [poids, unitePoids])

  const poidsLb = useMemo(() => {
    const p = parseFloat(poids)
    if (!p) return 0
    return unitePoids === 'kg' ? arrondir(p * 2.205, 3) : p
  }, [poids, unitePoids])

  const bsaChien = useMemo(() => {
    if (!poidsKg) return 0
    return arrondir(0.101 * Math.pow(poidsKg, 0.667), 4)
  }, [poidsKg])

  const bsaChat = useMemo(() => {
    if (!poidsKg) return 0
    return arrondir(0.100 * Math.pow(poidsKg, 0.667), 4)
  }, [poidsKg])

  // ─── TEMPÉRATURE ────────────────────────────────
  const [temp, setTemp] = useState('')
  const [uniteTemp, setUniteTemp] = useState('C')

  const tempConvertie = useMemo(() => {
    const valeur = parseFloat(temp)
    if (isNaN(valeur) || temp === '') return ''
    if (uniteTemp === 'C') return arrondir((valeur * 9/5) + 32, 1)
    return arrondir((valeur - 32) * 5/9, 1)
  }, [temp, uniteTemp])

  // ─── VOLUME ─────────────────────────────────────
  const [volume1, setVolume1] = useState('')
  const [uniteVol1, setUniteVol1] = useState('ml')
  const [uniteVol2, setUniteVol2] = useState('oz')


  // ─── MASSE ──────────────────────────────────────
  const [masse1, setMasse1] = useState('')
  const [uniteMasse1, setUniteMasse1] = useState('mg')
  const [uniteMasse2, setUniteMasse2] = useState('mcg')


  // ─── MESURES ────────────────────────────────────
  const [mesure1, setMesure1] = useState('')
  const [uniteMesure1, setUniteMesure1] = useState('cm')
  const [uniteMesure2, setUniteMesure2] = useState('pouce')


  // Champ de poids ou de température, avec ses deux unités.
  function champAvecUnites(id, label, valeur, onValeur, unites, unite, onUnite, placeholder) {
    return (
      <div className="outil-ligne">
        <label htmlFor={id}>{label}</label>
        <div className="fluido-poids-champ outil-champ--court">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={valeur}
            onChange={e => onValeur(e.target.value.replace(',', '.'))}
            placeholder={placeholder}
          />
          <div className="fluido-unites" role="radiogroup" aria-label={t('Unité')}>
            {unites.map(([id, texte]) => (
              <button key={id} type="button" role="radio" aria-checked={unite === id}
                className={unite === id ? 'actif' : ''} onClick={() => onUnite(id)}>
                {texte}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page-calculateurs outil-page">
      <div className="outil">

        {/* ─── SÉLECTEUR DE TYPE ──────────────── */}
        <div className="conversion-modes">
          {MODES.map(m => (
            <button
              key={m.id}
              className={`conversion-mode-btn ${mode === m.id ? 'actif' : ''}`}
              onClick={() => setMode(m.id)}
            >
              <img src={m.svg} alt="" className="conversion-mode-icone" />
              <span className="conversion-mode-label">{m.label}</span>
            </button>
          ))}
        </div>

        {/* ─── POIDS ──────────────────────────── */}
        {mode === 'poids' && (
          <>
            <section className="outil-section" aria-labelledby="conv-poids-titre">
              <h2 id="conv-poids-titre" className="fluido-section-entete">{t('Poids et surface corporelle')}</h2>
              <div className="fluido-carte outil-carte">
                {champAvecUnites('conv-poids', t('Poids de l\'animal'), poids, setPoids, [['kg', 'kg'], ['lb', 'lb']], unitePoids, setUnitePoids, 'Ex: 10')}
              </div>
            </section>

            {poidsKg > 0 && (
              <div className="fluido-carte outil-resultat" aria-live="polite">
                <span className="fluido-etiquette">{unitePoids === 'lb' ? t('En kilogrammes') : t('En livres')}</span>
                <strong className="fluido-entretien-valeur">
                  {decimal(unitePoids === 'lb' ? poidsKg : poidsLb)} <span>{unitePoids === 'lb' ? 'kg' : 'lb'}</span>
                </strong>
                <div className="outil-detail">
                  <span className="conversion-espece"><img src="/icone-chien.svg" alt="" />{t('Surface corporelle, chien')}</span>
                  <b>{decimal(bsaChien)} m²</b>
                </div>
                <div className="outil-detail">
                  <span className="conversion-espece"><img src="/icone-chat.svg" alt="" />{t('Surface corporelle, chat')}</span>
                  <b>{decimal(bsaChat)} m²</b>
                </div>
              </div>
            )}

            <CarteConversion
              id="conv-masse" titre={t('Conversion de masse')} unites={UNITES_MASSE} placeholder="Ex: 500"
              valeur={masse1} onValeur={setMasse1} de={uniteMasse1} onDe={setUniteMasse1} vers={uniteMasse2} onVers={setUniteMasse2}
            />
          </>
        )}

        {/* ─── TEMPÉRATURE ────────────────────── */}
        {mode === 'temperature' && (
          <>
            <section className="outil-section" aria-labelledby="conv-temp-titre">
              <h2 id="conv-temp-titre" className="fluido-section-entete">{t('Température')}</h2>
              <div className="fluido-carte outil-carte">
                {champAvecUnites('conv-temp', t('Température'), temp, setTemp, [['C', '°C'], ['F', '°F']], uniteTemp, setUniteTemp, uniteTemp === 'C' ? 'Ex: 38.5' : 'Ex: 101.3')}
              </div>
            </section>

            {tempConvertie !== '' && (
              <div className="fluido-carte outil-resultat" aria-live="polite">
                <span className="fluido-etiquette">{uniteTemp === 'C' ? t('En Fahrenheit') : t('En Celsius')}</span>
                <strong className="fluido-entretien-valeur">
                  {decimal(tempConvertie)} <span>{uniteTemp === 'C' ? '°F' : '°C'}</span>
                </strong>
              </div>
            )}
          </>
        )}

        {/* ─── VOLUME ─────────────────────────── */}
        {mode === 'volume' && (
          <CarteConversion
            id="conv-volume" titre={t('Conversion de volume')} unites={UNITES_VOLUME} placeholder="Ex: 100"
            valeur={volume1} onValeur={setVolume1} de={uniteVol1} onDe={setUniteVol1} vers={uniteVol2} onVers={setUniteVol2}
          />
        )}

        {/* ─── MESURES ────────────────────────── */}
        {mode === 'mesure' && (
          <CarteConversion
            id="conv-mesure" titre={t('Conversion de mesures')} unites={UNITES_MESURE} placeholder="Ex: 30"
            valeur={mesure1} onValeur={setMesure1} de={uniteMesure1} onDe={setUniteMesure1} vers={uniteMesure2} onVers={setUniteMesure2}
          />
        )}

      </div>
    </div>
  )
}
