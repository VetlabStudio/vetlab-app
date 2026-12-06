import { useState, useMemo, useRef } from 'react'
import { t, decimal } from '../lib/i18n'
import BarreResultat from '../components/BarreResultat'

function arrondir(val, decimales = 1) {
  if (!val || isNaN(val) || !isFinite(val)) return null
  return Math.round(val * Math.pow(10, decimales)) / Math.pow(10, decimales)
}

const TYPES_CHOCOLAT = [
  { id: 'blanc',        label: t('Chocolat blanc'),                              theobromine: 0,    description: '~0 mg/g',      danger: null },
  { id: 'lait',         label: t('Chocolat au lait'),                            theobromine: 2.5,  description: '~2.5 mg/g',   danger: null },
  { id: 'noir',         label: t('Chocolat noir mi-sucré (50-70%)'),             theobromine: 5.3,  description: '~5.3 mg/g',   danger: null },
  { id: 'noir_intense', label: t('Chocolat noir intense / à cuire'),             theobromine: 14,   description: '~14 mg/g',    danger: 'attention' },
  { id: 'cacao_inst',   label: t('Cacao instantané (Nesquik, chocolat chaud)'), theobromine: 4.8,  description: '~4.8 mg/g',   danger: null },
  { id: 'cacao',        label: t('Cacao pur non sucré (poudre à pâtisserie)'),  theobromine: 26,   description: '~26 mg/g',    danger: 'critique' },
]

const COULEUR_DANGER = {
  attention: '#D7A35C',
  critique:  '#7A2246',
}

const SEUILS = [
  { label: t('Premiers symptômes'),     min: 20,  max: 40,  couleur: '#D2CA5F' },
  { label: t('Symptômes graves'),       min: 40,  max: 80,  couleur: '#D7A35C' },
  { label: t('Potentiellement mortel'), min: 80,  max: null, couleur: '#7A2246' },
]

function getNiveau(doseKg) {
  if (doseKg < 20) return null
  if (doseKg < 40) return 'attention'
  if (doseKg < 80) return 'danger'
  return 'critique'
}

export default function ToxiciteChocolat() {
  const [poids, setPoids] = useState('')
  const [unitePoids, setUnitePoids] = useState('kg')
  const [typeChocolat, setTypeChocolat] = useState('lait')
  const [quantite, setQuantite] = useState('')
  const [dropdownOuvert, setDropdownOuvert] = useState(false)
  const [demarcheOuverte, setDemarcheOuverte] = useState(false)
  // Carte du résultat, rappelée en bas tant qu'elle n'est pas à l'écran.
  const refResultat = useRef(null)

  const poidsKg = useMemo(() => {
    const p = parseFloat(poids)
    if (!p || p <= 0) return 0
    return unitePoids === 'lb' ? arrondir(p / 2.205, 3) : p
  }, [poids, unitePoids])

  const chocolat = TYPES_CHOCOLAT.find(t => t.id === typeChocolat)

  const resultat = useMemo(() => {
    const q = parseFloat(quantite)
    if (!q || !poidsKg || !chocolat) return null
    const theobromine = q * chocolat.theobromine
    const doseKg = poidsKg > 0 ? theobromine / poidsKg : 0
    return {
      theobromine: arrondir(theobromine) ?? 0,
      doseKg: arrondir(doseKg, 1) ?? 0,
      niveau: getNiveau(doseKg),
    }
  }, [quantite, poidsKg, chocolat])

  const niveauConfig = {
    attention: { couleur: '#7a6500', bg: '#fff9e0', border: '#D2CA5F', icone: '/icone-avertissement.svg', texte: t('Attention - Symptômes possibles'), conseil: t('La dose ingérée peut entraîner des symptômes légers (vomissements, diarrhée, agitation). Un suivi clinique est recommandé et une décontamination peut être envisagée si l\'ingestion est récente.') },
    danger:    { couleur: '#7a4000', bg: '#fff3e0', border: '#D7A35C', icone: '/icone-urgence.svg',       texte: t('Danger - Symptômes graves probables'), conseil: t('Dose associée à des symptômes graves (tachycardie, tremblements, convulsions). Une décontamination immédiate et une prise en charge symptomatique sont indiquées. Contacter le centre antipoison vétérinaire au besoin.') },
    critique:  { couleur: '#7A2246', bg: '#ffeaea', border: '#7A2246', icone: '/icone-poison.svg',        texte: t('Dose supérieure à la dose létale minimale connue (80 mg/kg). Prise en charge d\'urgence requise. Si ingestion < 2h : induction des vomissements et charbon activé. Il n\'existe pas d\'antidote : traitement symptomatique uniquement.') },
  }

  function changerUnitePoids(unite) {
    if (unite === unitePoids) return
    const v = parseFloat(poids)
    if (v > 0) setPoids(String(unite === 'kg' ? arrondir(v / 2.205, 2) : arrondir(v * 2.205, 1)))
    setUnitePoids(unite)
  }

  return (
    <div className="page-calculateurs outil-page">
      <div className="outil">

        {/* ─── PATIENT ────────────────────────── */}
        <div className="fluido-carte outil-carte">
          <div className="outil-ligne">
            <label htmlFor="choco-poids">{t('Poids du patient')}</label>
            <div className="fluido-poids-champ outil-champ--court">
              <input
                id="choco-poids"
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
        </div>

        {/* ─── INGESTION ──────────────────────── */}
        <section className="outil-section" aria-labelledby="choco-ingestion">
          <h2 id="choco-ingestion" className="fluido-section-entete">{t('Ingestion')}</h2>
          <div className="fluido-carte outil-carte">
            <div className="outil-bloc">
              <span className="outil-etiquette" id="choco-type">{t('Type de chocolat')}</span>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-expanded={dropdownOuvert}
                  aria-labelledby="choco-type"
                  onClick={() => setDropdownOuvert(o => !o)}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    minHeight: 44, padding: '10px 14px', borderRadius: 22, cursor: 'pointer',
                    background: '#F8F6FD', border: '1px solid #E2DDF3', fontFamily: 'var(--font)',
                    color: 'var(--text-primary)', fontSize: 14.5, textAlign: 'left', gap: 8,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                    {chocolat?.danger && (
                      <span style={{
                        width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                        background: COULEUR_DANGER[chocolat.danger],
                      }} />
                    )}
                    <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {chocolat?.label}
                    </span>
                    <span style={{ color: 'var(--text-hint)', fontSize: 13, flexShrink: 0 }}>
                      {chocolat?.description}
                    </span>
                  </span>
                  <i className={`ti ${dropdownOuvert ? 'ti-chevron-up' : 'ti-chevron-down'}`}
                    style={{ color: 'var(--text-hint)', fontSize: 16, flexShrink: 0 }} />
                </button>

                {dropdownOuvert && (
                  <div style={{
                    position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 10,
                    background: 'var(--bg-card)', border: '1.5px solid var(--border)',
                    borderRadius: 12, overflow: 'hidden',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.10)',
                  }}>
                    {TYPES_CHOCOLAT.map((typ, i) => (
                      <button
                        key={typ.id}
                        type="button"
                        onClick={() => { setTypeChocolat(typ.id); setDropdownOuvert(false) }}
                        style={{
                          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                          padding: '11px 16px', background: typeChocolat === typ.id ? 'var(--primary)' : 'transparent',
                          color: typeChocolat === typ.id ? '#fff' : 'var(--text-primary)',
                          border: 'none', borderTop: i > 0 ? '1px solid var(--border)' : 'none',
                          cursor: 'pointer', textAlign: 'left', fontSize: 14,
                        }}
                      >
                        <span style={{
                          width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                          background: typ.danger
                            ? COULEUR_DANGER[typ.danger]
                            : typeChocolat === typ.id ? 'rgba(255,255,255,0.4)' : 'var(--border)',
                        }} />
                        <span style={{ flex: 1 }}>{typ.label}</span>
                        <span style={{
                          fontSize: 12, flexShrink: 0,
                          color: typeChocolat === typ.id ? 'rgba(255,255,255,0.7)' : 'var(--text-hint)',
                        }}>
                          {typ.description}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="outil-ligne">
              <label htmlFor="choco-quantite">{t('Quantité ingérée')}</label>
              <div className="fluido-poids-champ outil-champ--court">
                <input
                  id="choco-quantite"
                  type="text"
                  inputMode="decimal"
                  value={quantite}
                  onChange={e => setQuantite(e.target.value.replace(',', '.'))}
                  placeholder="Ex: 50"
                />
                <span className="outil-unite">g</span>
              </div>
            </div>
          </div>
        </section>

        {/* ─── RÉSULTAT ───────────────────────── */}
        {resultat && (
          <section className="outil-section" aria-labelledby="choco-resultat">
            <h2 id="choco-resultat" className="fluido-section-entete">{t('Résultat')}</h2>
            <div className="fluido-carte outil-resultat" ref={refResultat} aria-live="polite">
              <span className="fluido-etiquette">{t('Dose par kg de poids')}</span>
              <strong className="fluido-entretien-valeur">{decimal(resultat.doseKg)} <span>mg/kg</span></strong>
              <div className="outil-detail">
                <span>{t('Théobromine ingérée')}</span>
                <b>{decimal(resultat.theobromine)} mg</b>
              </div>

              {resultat.niveau ? (
                <div className="choco-alerte" style={{
                  background: niveauConfig[resultat.niveau].bg,
                  border: `1.5px solid ${niveauConfig[resultat.niveau].border}`,
                  color: niveauConfig[resultat.niveau].couleur,
                }}>
                  <p className="choco-alerte-titre">
                    <img src={niveauConfig[resultat.niveau].icone}
                      alt=""
                      className={`choco-icone-${resultat.niveau}`}
                      style={{ width: 28, height: 28, verticalAlign: 'middle', marginRight: 6 }} />
                    {niveauConfig[resultat.niveau].texte}
                  </p>
                  <p className="choco-alerte-conseil">{niveauConfig[resultat.niveau].conseil}</p>
                </div>
              ) : (
                <div className="choco-alerte" style={{ background: '#e8f5e9', border: '1.5px solid #81c784', color: '#2e7d32' }}>
                  <p className="choco-alerte-titre">
                    <img src="/icone-check.svg" alt="" className="choco-icone-check"
                      style={{ width: 18, height: 18, verticalAlign: 'middle', marginRight: 6 }} />
                    {t('Dose sous le seuil de toxicité')}
                  </p>
                  <p className="choco-alerte-conseil">{t('La dose calculée est en deçà du seuil clinique. Surveiller l\'animal et réévaluer si la quantité réelle ingérée est incertaine.')}</p>
                </div>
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
                    [t('Théobromine ingérée'), `${decimal(parseFloat(quantite))} g × ${decimal(chocolat.theobromine)} mg/g = ${decimal(resultat.theobromine)} mg`],
                    [t('Dose par kg de poids'), `${decimal(resultat.theobromine)} mg ÷ ${decimal(arrondir(poidsKg, 2))} kg = ${decimal(resultat.doseKg)} mg/kg`],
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

        {/* ─── TABLEAU DE RÉFÉRENCE ───────────── */}
        <section className="outil-section" aria-labelledby="choco-seuils">
          <h2 id="choco-seuils" className="fluido-section-entete">{t('Seuils de toxicité (théobromine)')}</h2>
          <div className="fluido-carte outil-carte">
            {SEUILS.map((s, i) => (
              <div key={i} className="choco-seuil">
                <span className="choco-seuil-dot" style={{ background: s.couleur }}></span>
                <span className="choco-seuil-label">{s.label}</span>
                <span className="choco-seuil-dose">
                  {s.max ? `${s.min}-${s.max} mg/kg` : `> ${s.min} mg/kg`}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ─── AVERTISSEMENT ──────────────────── */}
        <div className="calc-avertissement">
          <i className="ti ti-alert-circle"></i>
          {t('Les concentrations en théobromine sont des estimations moyennes, elles varient selon la marque et le pourcentage de cacao. En cas de doute sur la quantité ingérée, utiliser la valeur la plus élevée pour le type de chocolat concerné.')}
        </div>

      </div>

      <BarreResultat cible={refResultat} etiquette={t('Dose par kg de poids')} valeur={resultat ? `${decimal(resultat.doseKg)} mg/kg` : null} />
    </div>
  )
}
