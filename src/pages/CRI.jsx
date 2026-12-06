import { useState, useMemo, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { t, decimal } from '../lib/i18n'
import BarreResultat from '../components/BarreResultat'

const VOLUMES_SAC = [250, 500, 1000]

function arrondir(val, decimales = 2) {
  return Math.round(val * Math.pow(10, decimales)) / Math.pow(10, decimales)
}

export default function CRI() {
  const location = useLocation()

  /* ─── VALEURS REÇUES DE LA FLUIDOTHÉRAPIE ─────────────
     Lues une seule fois au montage, puis effacées de
     l'historique pour qu'un rechargement reparte propre. */
  const recu = location.state && location.state.debit ? location.state : null

  const [poids, setPoids] = useState(recu?.poidsKg ? String(arrondir(recu.poidsKg, 2)) : '')
  const [unitePoids, setUnitePoids] = useState('kg')
  const [debit, setDebit] = useState(recu?.debit ? String(arrondir(recu.debit, 1)) : '')
  const [uniteDebit, setUniteDebit] = useState(recu ? 'ml/h' : 'ml/kg/h')
  const [provenance, setProvenance] = useState(Boolean(recu))
  const [volumeSac, setVolumeSac] = useState(500)
  const [sacAutre, setSacAutre] = useState(false)
  const [doseCharge, setDoseCharge] = useState('')
  const [dosageCRI, setDosageCRI] = useState('')
  const [uniteDosage, setUniteDosage] = useState('mg/kg/h')
  const [concentration, setConcentration] = useState('')
  // La dose de charge est facultative : son champ s'ouvre au besoin.
  const [avecCharge, setAvecCharge] = useState(false)
  const [demarcheOuverte, setDemarcheOuverte] = useState(false)
  // Carte du résultat, rappelée en bas tant qu'elle n'est pas à l'écran.
  const refResultat = useRef(null)

useEffect(() => {
  if (!recu) return
  try {
    // React Router range son state sous history.state.usr
    window.history.replaceState({ ...window.history.state, usr: null }, '')
  } catch {
    /* sans conséquence si le navigateur refuse */
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [])

  function repartirDeZero() {
    setPoids('')
    setDebit('')
    setUniteDebit('ml/kg/h')
    setProvenance(false)
  }

  // ─── CALCULS ─────────────────────────────────────────

  const poidsKg = useMemo(() => {
    const p = parseFloat(poids)
    if (!p || p <= 0) return 0
    return unitePoids === 'lb' ? arrondir(p / 2.205) : p
  }, [poids, unitePoids])

  const debitMlH = useMemo(() => {
    const d = parseFloat(debit)
    if (!d) return 0
    if (uniteDebit === 'ml/h') return arrondir(d)
    if (!poidsKg) return 0
    return arrondir(d * poidsKg)
  }, [debit, poidsKg, uniteDebit])

  const dureeSac = useMemo(() => {
    if (!debitMlH || !volumeSac) return 0
    return arrondir(volumeSac / debitMlH, 1)
  }, [debitMlH, volumeSac])

  const doseChargeVal = parseFloat(doseCharge)
  const dosageCRIVal = parseFloat(dosageCRI)
  const concentrationVal = parseFloat(concentration)

  const mlDoseCharge = useMemo(() => {
    if (!doseChargeVal || !poidsKg || !concentrationVal) return 0
    return arrondir((doseChargeVal * poidsKg) / concentrationVal)
  }, [doseChargeVal, poidsKg, concentrationVal])

  const mlDansSac = useMemo(() => {
    if (!dosageCRIVal || !poidsKg || !volumeSac || !concentrationVal || !debitMlH) return 0
    const dosageHoraire = uniteDosage === 'mg/kg/jour' ? dosageCRIVal / 24 : dosageCRIVal
    return arrondir((dosageHoraire * poidsKg * volumeSac) / (concentrationVal * debitMlH))
  }, [dosageCRIVal, poidsKg, volumeSac, concentrationVal, debitMlH, uniteDosage])

  // Nombres affichés à la façon de la langue (virgule en français).
  const n = v => decimal(v)

  const dosageHoraire = uniteDosage === 'mg/kg/jour' ? dosageCRIVal / 24 : dosageCRIVal
  const mgParHeure = arrondir(dosageHoraire * poidsKg)
  const mgDansSac = debitMlH ? arrondir((dosageHoraire * poidsKg * volumeSac) / debitMlH) : 0

  function changerUnitePoids(unite) {
    if (unite === unitePoids) return
    const v = parseFloat(poids)
    if (v > 0) setPoids(String(unite === 'kg' ? arrondir(v / 2.205, 2) : arrondir(v * 2.205, 1)))
    setUnitePoids(unite)
  }

  const debitManquant = mlDansSac <= 0 && (dosageCRIVal > 0 || concentrationVal > 0) && !debitMlH

  return (
    <div className="page-calculateurs outil-page cri-page">
      <div className="outil">

        {/* ─── PROVENANCE ─────────────────────── */}
        {provenance && (
          <div className="cri-provenance">
            <div>
              <i className="ti ti-arrow-down-circle"></i>
              {t('Poids et débit repris du calculateur de fluidothérapie.')}
            </div>
            <button onClick={repartirDeZero}>{t('Repartir à zéro')}</button>
          </div>
        )}

        {/* ─── PATIENT ────────────────────────── */}
        <div className="fluido-carte outil-carte">
          <div className="outil-ligne">
            <label htmlFor="cri-poids">{t('Poids du patient')}</label>
            <div className="fluido-poids-champ outil-champ--court">
              <input
                id="cri-poids"
                type="text"
                inputMode="decimal"
                value={poids}
                onChange={e => { setPoids(e.target.value.replace(',', '.')); setProvenance(false) }}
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
        </div>

        {/* ─── FLUIDES ────────────────────────── */}
        <section className="outil-section" aria-labelledby="cri-fluides">
          <h2 id="cri-fluides" className="fluido-section-entete">{t('Fluides')}</h2>
          <div className="fluido-carte outil-carte">
            <div className="outil-ligne">
              <label htmlFor="cri-debit">{t('Débit')}</label>
              <div className="fluido-poids-champ">
                <input
                  id="cri-debit"
                  type="text"
                  inputMode="decimal"
                  value={debit}
                  onChange={e => { setDebit(e.target.value.replace(',', '.')); setProvenance(false) }}
                  placeholder="Ex: 5"
                />
                <div className="fluido-unites" role="radiogroup" aria-label={t('Unité du débit')}>
                  {['ml/kg/h', 'ml/h'].map(u => (
                    <button key={u} type="button" role="radio" aria-checked={uniteDebit === u}
                      className={uniteDebit === u ? 'actif' : ''} onClick={() => setUniteDebit(u)}>
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {debitMlH > 0 && uniteDebit === 'ml/kg/h' && (
              <p className="outil-sous">{t('Soit {d} ml/h', { d: n(debitMlH) })}</p>
            )}

            <div className="outil-sep"></div>

            <div className="outil-bloc">
              <div className="outil-ligne">
                <span className="outil-etiquette" id="cri-sac">{t('Sac')}</span>
                {dureeSac > 0 && <span className="outil-sous outil-sous--ligne">{t('Dure {d} h', { d: n(dureeSac) })}</span>}
              </div>
              <div className="fluido-valeurs" role="radiogroup" aria-labelledby="cri-sac">
                {VOLUMES_SAC.map(v => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={!sacAutre && volumeSac === v}
                    className={`fluido-valeur-btn ${!sacAutre && volumeSac === v ? 'actif' : ''}`}
                    onClick={() => { setSacAutre(false); setVolumeSac(v) }}
                  >
                    {v} ml
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={sacAutre}
                  className={`fluido-valeur-btn ${sacAutre ? 'actif' : ''}`}
                  onClick={() => { setSacAutre(true); setVolumeSac('') }}
                >
                  {t('Autre')}
                </button>
              </div>
              {sacAutre && (
                <div className="outil-ligne">
                  <label htmlFor="cri-volume">{t('Volume du sac')}</label>
                  <div className="fluido-poids-champ outil-champ--court">
                    <input
                      id="cri-volume"
                      type="text"
                      inputMode="decimal"
                      value={volumeSac}
                      onChange={e => {
                        const v = e.target.value.replace(',', '.')
                        setVolumeSac(v === '' ? '' : (parseFloat(v) || 0))
                      }}
                      placeholder="Ex: 100"
                      autoFocus
                    />
                    <span className="outil-unite">ml</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ─── MÉDICAMENT ─────────────────────── */}
        <section className="outil-section" aria-labelledby="cri-medicament">
          <h2 id="cri-medicament" className="fluido-section-entete">{t('Médicament')}</h2>
          <div className="fluido-carte outil-carte">
            <div className="outil-ligne">
              <label htmlFor="cri-dosage">{t('Dosage du CRI')}</label>
              <div className="fluido-poids-champ">
                <input
                  id="cri-dosage"
                  type="text"
                  inputMode="decimal"
                  value={dosageCRI}
                  onChange={e => setDosageCRI(e.target.value.replace(',', '.'))}
                  placeholder="0"
                />
                <div className="fluido-unites" role="radiogroup" aria-label={t('Unité du dosage')}>
                  <button type="button" role="radio" aria-checked={uniteDosage === 'mg/kg/h'}
                    className={uniteDosage === 'mg/kg/h' ? 'actif' : ''} onClick={() => setUniteDosage('mg/kg/h')}>
                    mg/kg/h
                  </button>
                  <button type="button" role="radio" aria-checked={uniteDosage === 'mg/kg/jour'} aria-label={t('mg/kg/jour')}
                    className={uniteDosage === 'mg/kg/jour' ? 'actif' : ''} onClick={() => setUniteDosage('mg/kg/jour')}>
                    {t('/jour')}
                  </button>
                </div>
              </div>
            </div>

            <div className="outil-ligne">
              <label htmlFor="cri-conc">{t('Concentration')}</label>
              <div className="fluido-poids-champ outil-champ--court">
                <input
                  id="cri-conc"
                  type="text"
                  inputMode="decimal"
                  value={concentration}
                  onChange={e => setConcentration(e.target.value.replace(',', '.'))}
                  placeholder="0"
                />
                <span className="outil-unite">mg/ml</span>
              </div>
            </div>

            <div className="outil-sep"></div>

            {avecCharge || doseCharge !== '' ? (
              <div className="outil-ligne">
                <label htmlFor="cri-charge">{t('Dose de charge')}</label>
                <div className="fluido-poids-champ outil-champ--court">
                  <input
                    id="cri-charge"
                    type="text"
                    inputMode="decimal"
                    value={doseCharge}
                    onChange={e => setDoseCharge(e.target.value.replace(',', '.'))}
                    placeholder="0"
                    autoFocus={avecCharge && doseCharge === ''}
                  />
                  <span className="outil-unite">mg/kg IV</span>
                </div>
              </div>
            ) : (
              <button type="button" className="outil-ajout" onClick={() => setAvecCharge(true)}>
                <i className="ti ti-plus" aria-hidden="true"></i>{t('Ajouter une dose de charge')}
              </button>
            )}
          </div>
        </section>

        {debitManquant && (
          <p className="outil-alerte">
            <i className="ti ti-alert-circle" aria-hidden="true"></i>
            {t('Le champ Débit est requis pour afficher les résultats.')}
          </p>
        )}

        {/* ─── RÉSULTAT ───────────────────────── */}
        {mlDansSac > 0 && (
          <section className="outil-section" aria-labelledby="cri-resultat">
            <h2 id="cri-resultat" className="fluido-section-entete">{t('Résultat')}</h2>
            <div className="fluido-carte outil-resultat" ref={refResultat}>
              <span className="fluido-etiquette">{t('À ajouter dans le sac de {v} ml', { v: n(volumeSac) })}</span>
              <strong className="fluido-entretien-valeur">{n(mlDansSac)} <span>ml</span></strong>
              <ol className="outil-etapes">
                <li><b className="outil-num">1</b><span>{t('Retire {v} ml de fluide du sac.', { v: n(mlDansSac) })}</span></li>
                <li><b className="outil-num">2</b><span>{t('Ajoute {v} ml de médicament ({c} mg/ml).', { v: n(mlDansSac), c: n(concentrationVal) })}</span></li>
                <li><b className="outil-num">3</b><span>{t('Perfuse à {d} ml/h : le sac dure {h} h.', { d: n(debitMlH), h: n(dureeSac) })}</span></li>
              </ol>
              {mlDoseCharge > 0 && (
                <div className="cri-charge"><span>{t('Dose de charge, IV')}</span><b>{n(mlDoseCharge)} ml</b></div>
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
                    uniteDebit === 'ml/kg/h' && [t('Débit en ml/h'), `${n(parseFloat(debit))} ml/kg/h × ${n(poidsKg)} kg = ${n(debitMlH)} ml/h`],
                    uniteDosage === 'mg/kg/jour' && [t('Dosage par heure'), `${n(dosageCRIVal)} mg/kg/${t('jour')} ÷ 24 = ${n(arrondir(dosageHoraire, 3))} mg/kg/h`],
                    [t('Médicament par heure'), `${n(arrondir(dosageHoraire, 3))} mg/kg/h × ${n(poidsKg)} kg = ${n(mgParHeure)} mg/h`],
                    [t('Durée du sac'), `${n(volumeSac)} ml ÷ ${n(debitMlH)} ml/h = ${n(dureeSac)} h`],
                    [t('Médicament dans le sac'), `${n(mgParHeure)} mg/h × ${n(volumeSac)} ml ÷ ${n(debitMlH)} ml/h = ${n(mgDansSac)} mg`],
                    [t('Volume à ajouter'), `${n(mgDansSac)} mg ÷ ${n(concentrationVal)} mg/ml = ${n(mlDansSac)} ml`],
                    mlDoseCharge > 0 && [t('Dose de charge'), `${n(doseChargeVal)} mg/kg × ${n(poidsKg)} kg ÷ ${n(concentrationVal)} mg/ml = ${n(mlDoseCharge)} ml`],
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
        <div className="calc-avertissement fluido-avertissement">
          <i className="ti ti-alert-circle"></i>
          {t('Valide toujours le dosage avec un vétérinaire responsable avant d\'administrer. Ce calculateur est un outil d\'aide, votre jugement clinique prime en tout temps.')}
        </div>
      </div>

      {/* ─── RÉSULTAT EN BAS, TANT QUE LA CARTE N'EST PAS À L'ÉCRAN ─── */}
      <BarreResultat
        cible={refResultat}
        etiquette={t('À ajouter dans le sac de {v} ml', { v: n(volumeSac) })}
        valeur={mlDansSac > 0 ? `${n(mlDansSac)} ml` : null}
      />
    </div>
  )
}
