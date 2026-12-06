import { useState, useMemo, useRef } from 'react'
import { t, decimal } from '../lib/i18n'
import SelecteurEspece from '../components/SelecteurEspece'
import BarreResultat from '../components/BarreResultat'

/* ════════════════════════════════════════════════════════════
   TRANSFUSION SANGUINE

   Volumes et formules : table de référence des produits
   sanguins (WB 2 mL/kg par point d'hématocrite, pRBC formule
   à fraction, plasma 10 à 20 mL/kg).
   Typage et épreuve croisée : MSD Veterinary Manual.
   Protocole d'administration et procédure : manuel de
   techniques, section Transfusions.
   ════════════════════════════════════════════════════════════ */

// Volume sanguin selon l'espèce (mL/kg)
const VOLUME_SANGUIN = { chien: 90, chat: 60 }

/* Plages de dose usuelles, servent de garde-fou au résultat.
   Au-delà, la page avertit plutôt que de bloquer. */
const PRODUITS = {
  complet: {
    id: 'complet',
    label: t('Sang complet'),
    court: t('Sang complet'),
    avecHematocrite: true,
    exempleHt: '45',
    indiceHt: t('Donneur, généralement entre 40 et 50 %'),
    libelleHt: t('Hématocrite du donneur'),
    plageMax: 20,
  },
  culot: {
    id: 'culot',
    label: t('Culot globulaire'),
    court: t('Culot'),
    avecHematocrite: true,
    exempleHt: '70',
    indiceHt: t('Poche, généralement entre 60 et 80 %'),
    libelleHt: t('Hématocrite de la poche'),
    plageMax: 10,
  },
  plasma: {
    id: 'plasma',
    label: t('Plasma frais congelé'),
    court: t('Plasma'),
    avecHematocrite: false,
    doses: [10, 15, 20],
    plageMax: 20,
  },
}

const DUREE_MAX_HEURES = 4       // au-delà, risque de croissance bactérienne
const DEBIT_DEPART = 0.5         // mL/kg/h pendant 10 à 15 min

const TYPAGE = {
  chien: [
    t('Typage DEA 1 fortement recommandé avant la première transfusion.'),
    t('Épreuve croisée majeure requise plus de 4 jours après toute transfusion antérieure.'),
  ],
  chat: [
    t('Typage AB essentiel avant toute transfusion : les chats ont des anticorps naturels.'),
    t('Épreuve croisée recommandée peu importe l’historique, dès 2 jours après une transfusion antérieure.'),
  ],
}

const MATERIEL_COMMUN = [
  t('Produit sanguin'),
  t('Feuille de suivi'),
]

const MATERIEL_GROS = [
  t('Tubulure d’administration avec filtre intégré'),
]

const MATERIEL_PETIT = [
  t('Perforateur à filtre 18 microns'),
  t('Filtre 18 microns'),
  t('Seringue de taille appropriée'),
  t('Rallonge, pas de microbore'),
]

const ETAPES = [
  t('Mettre des gants d’examen.'),
  t('Gros volumes : perforer la poche avec la tubulure munie du filtre intégré. Petits volumes : perforer avec un perforateur à filtre ou un connecteur Clave, et utiliser une aiguille de gros calibre s’il n’y a pas de valve à déplacement négatif. Prélever le volume voulu dans une seringue, puis monter la rallonge et le filtre. L’ordre entre la seringue et le bout de la rallonge n’a pas d’importance.'),
  t('Purger la tubulure ou la rallonge, filtre inclus.'),
  t('Raccorder au cathéter intraveineux du patient.'),
  t('Régler la pompe, ou le débit manuel, au débit de départ.'),
  t('Augmenter le débit aux 10 à 15 minutes en l’absence de réaction. Prendre et noter les signes vitaux avant chaque augmentation.'),
  t('Une fois le débit maximal atteint, prendre et noter les signes vitaux à chaque heure.'),
  t('À la fin, rincer la tubulure au salin.'),
  t('Vérifier l’hématocrite et les protéines totales 1 à 2 heures après la transfusion.'),
  t('Surveiller les réactions transfusionnelles retardées dans les jours suivants.'),
]

const SURVEILLANCE = [
  t('Signes vitaux avant chaque augmentation de débit, soit aux 10 à 15 minutes au début.'),
  t('Signes vitaux à chaque heure une fois le débit maximal atteint.'),
  t('Hématocrite et protéines totales 1 à 2 heures après la fin.'),
  t('Contrôle 24 heures après, puis surveillance des réactions retardées.'),
]

// ─── OUTILS ──────────────────────────────────────────────────

function arrondir(val, decimales = 1) {
  if (!val || isNaN(val) || !isFinite(val)) return null
  return Math.round(val * Math.pow(10, decimales)) / Math.pow(10, decimales)
}

function formaterNombre(v) {
  if (v === null || !isFinite(v)) return '—'
  if (v >= 100) return String(Math.round(v))
  if (v < 0.1) return String(arrondir(v, 3))
  return String(arrondir(v, 2))
}

function nombreValide(texte) {
  const n = parseFloat(texte)
  return isFinite(n) ? n : null
}

// ─── COMPOSANT ───────────────────────────────────────────────

export default function TransfusionSanguine() {
  const [produitId, setProduitId] = useState('culot')
  const [espece, setEspece] = useState('chien')
  const [poids, setPoids] = useState('')
  const [unitePoids, setUnitePoids] = useState('kg')
  const [htActuel, setHtActuel] = useState('')
  const [htSouhaite, setHtSouhaite] = useState('')
  const [htProduit, setHtProduit] = useState('')
  const [dosePlasma, setDosePlasma] = useState(15)
  const [blocsOuverts, setBlocsOuverts] = useState([])
  const [demarcheOuverte, setDemarcheOuverte] = useState(false)
  // Carte du résultat, rappelée en bas tant qu'elle n'est pas à l'écran.
  const refResultat = useRef(null)

  const produit = PRODUITS[produitId]

  const poidsKg = useMemo(() => {
    const p = parseFloat(poids)
    if (!p || p <= 0) return 0
    return unitePoids === 'lb' ? arrondir(p / 2.205, 3) : p
  }, [poids, unitePoids])

  // ─── CALCUL ────────────────────────────────────────────────

  const calcul = useMemo(() => {
    if (!poidsKg) return { volume: null, message: null }

    if (!produit.avecHematocrite) {
      const brut = dosePlasma * poidsKg
      return { volume: arrondir(brut), volumeBrut: brut, message: null }
    }

    const a = nombreValide(htActuel)
    const s = nombreValide(htSouhaite)
    const d = nombreValide(htProduit)
    if (a === null || s === null || d === null) return { volume: null, message: null }

    if ([a, s, d].some(v => v <= 0 || v > 100)) {
      return { volume: null, message: t('Un hématocrite doit se situer entre 1 et 100 %.') }
    }
    if (s <= a) {
      return {
        volume: null,
        message: t('L’hématocrite souhaité doit être supérieur à l’hématocrite actuel.'),
      }
    }

    const brut = ((s - a) / d) * VOLUME_SANGUIN[espece] * poidsKg
    return { volume: arrondir(brut), volumeBrut: brut, message: null, hausse: s - a }
  }, [poidsKg, produit, dosePlasma, htActuel, htSouhaite, htProduit, espece])

  const volume = calcul.volume

  /* Rapport calculé sur le volume non arrondi : sinon le double
     arrondi du poids en livres puis du volume suffit à faire
     franchir la borne de quelques millièmes. */
  const mlParKg = calcul.volumeBrut && poidsKg ? calcul.volumeBrut / poidsKg : null

  /* Le garde-fou ne vaut que pour un volume déduit des
     hématocrites. Pour le plasma, la dose est choisie dans une
     liste qui est déjà la plage : avertir serait reprocher à
     l'utilisateur un choix que la page lui a offert. */
  const horsPlage = produit.avecHematocrite
    && mlParKg !== null
    && mlParKg > produit.plageMax

  const debitDepart = poidsKg ? DEBIT_DEPART * poidsKg : null
  const debitMoyen = volume ? volume / DUREE_MAX_HEURES : null

  // ─── ACTIONS ───────────────────────────────────────────────

  function basculerBloc(id) {
    setBlocsOuverts(prev =>
      prev.includes(id) ? prev.filter(b => b !== id) : [...prev, id]
    )
  }

  function changerProduit(id) {
    setProduitId(id)
    if (!PRODUITS[id].avecHematocrite) return
    setHtProduit('')
  }

  function blocReplie(id, icone, titre, contenu) {
    const ouvert = blocsOuverts.includes(id)
    return (
      <div className="bloc-repli" key={id}>
        <button
          type="button"
          className={`bloc-repli-entete ${ouvert ? 'ouvert' : ''}`}
          onClick={() => basculerBloc(id)}
          aria-expanded={ouvert}
        >
          <i className={`ti ${icone} bloc-repli-icone`}></i>
          <span className="bloc-repli-label">{titre}</span>
          <i className={`ti ti-chevron-${ouvert ? 'up' : 'down'}`}></i>
        </button>
        {ouvert && <div className="bloc-repli-contenu">{contenu}</div>}
      </div>
    )
  }

  function changerUnitePoids(unite) {
    if (unite === unitePoids) return
    const v = parseFloat(poids)
    if (v > 0) setPoids(String(unite === 'kg' ? arrondir(v / 2.205, 2) : arrondir(v * 2.205, 1)))
    setUnitePoids(unite)
  }

  // Champ d'hématocrite, en %.
  function champHt(id, label, valeur, onChange, exemple) {
    return (
      <div className="outil-ligne">
        <label htmlFor={id}>{label}</label>
        <div className="fluido-poids-champ outil-champ--court">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={valeur}
            onChange={e => onChange(e.target.value.replace(',', '.'))}
            placeholder={`Ex: ${exemple}`}
          />
          <span className="outil-unite">%</span>
        </div>
      </div>
    )
  }

  const n = v => decimal(formaterNombre(v))
  const poidsTexte = decimal(arrondir(poidsKg, 2))

  return (
    <div className="page-calculateurs outil-page">
      <div className="outil">

        {/* ─── PRODUIT ────────────────────────── */}
        <section className="outil-section" aria-labelledby="transf-produit">
          <h2 id="transf-produit" className="fluido-section-entete">{t('Produit sanguin')}</h2>
          <div className="fluido-carte outil-carte outil-bloc">
            <div className="fluido-valeurs" role="radiogroup" aria-labelledby="transf-produit">
              {Object.values(PRODUITS).map(p => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={produitId === p.id}
                  className={`fluido-valeur-btn ${produitId === p.id ? 'actif' : ''}`}
                  onClick={() => changerProduit(p.id)}
                >
                  {p.court}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ─── PATIENT ────────────────────────── */}
        <section className="outil-section" aria-labelledby="transf-patient">
          <h2 id="transf-patient" className="fluido-section-entete">{t('Patient')}</h2>
          <div className="fluido-carte outil-carte">
            <div className="outil-ligne">
              <span className="outil-etiquette">{t('Espèce')}</span>
              <div className="fluido-espece">
                <SelecteurEspece valeur={espece} onChange={setEspece} />
              </div>
            </div>
            {produit.avecHematocrite && (
              <p className="outil-sous">
                {t('Volume sanguin utilisé :')} <strong>{VOLUME_SANGUIN[espece]} mL/kg</strong>
              </p>
            )}
            <div className="outil-ligne">
              <label htmlFor="transf-poids">{t('Poids du patient')}</label>
              <div className="fluido-poids-champ outil-champ--court">
                <input
                  id="transf-poids"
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
        </section>

        {/* ─── HÉMATOCRITES OU DOSE ───────────── */}
        {produit.avecHematocrite ? (
          <section className="outil-section" aria-labelledby="transf-ht">
            <h2 id="transf-ht" className="fluido-section-entete">{t('Hématocrites')}</h2>
            <div className="fluido-carte outil-carte">
              {champHt('transf-ht-actuel', t('Hématocrite actuel'), htActuel, setHtActuel, '15')}
              {champHt('transf-ht-souhaite', t('Hématocrite souhaité'), htSouhaite, setHtSouhaite, '25')}
              <div className="outil-sep"></div>
              {champHt('transf-ht-produit', produit.libelleHt, htProduit, setHtProduit, produit.exempleHt)}
              <p className="outil-sous">{produit.indiceHt}</p>
            </div>
          </section>
        ) : (
          <section className="outil-section" aria-labelledby="transf-dose">
            <h2 id="transf-dose" className="fluido-section-entete">{t('Dose')}</h2>
            <div className="fluido-carte outil-carte outil-bloc">
              <div className="fluido-valeurs" role="radiogroup" aria-labelledby="transf-dose">
                {produit.doses.map(d => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={dosePlasma === d}
                    className={`fluido-valeur-btn ${dosePlasma === d ? 'actif' : ''}`}
                    onClick={() => setDosePlasma(d)}
                  >
                    {d} mL/kg
                  </button>
                ))}
              </div>
              <p className="outil-sous outil-sous--gauche">
                {t('Le plasma se dose au poids. L\'hématocrite n\'entre pas dans le calcul.')}
              </p>
            </div>
          </section>
        )}

        {/* ─── MESSAGE DE SAISIE ──────────────── */}
        {calcul.message && (
          <p className="outil-alerte">
            <i className="ti ti-alert-circle" aria-hidden="true"></i>
            {calcul.message}
          </p>
        )}

        {/* ─── RÉSULTAT ───────────────────────── */}
        {volume !== null && (
          <section className="outil-section" aria-labelledby="transf-resultat">
            <h2 id="transf-resultat" className="fluido-section-entete">{t('Résultat')}</h2>
            <div className="fluido-carte outil-resultat" ref={refResultat} aria-live="polite">
              <span className="fluido-etiquette">{t('Volume à transfuser')}</span>
              <strong className="fluido-entretien-valeur">{n(volume)} <span>mL</span></strong>
              {produit.avecHematocrite && (
                <p className="outil-note">
                  {t('{dose} mL/kg · plage usuelle jusqu\'à {max} mL/kg', { dose: n(mlParKg), max: produit.plageMax })}
                </p>
              )}
              {horsPlage && (
                <div className="transf-alerte">
                  <i className="ti ti-alert-triangle"></i>
                  {t('{dose} mL/kg dépasse la plage usuelle de {max} mL/kg pour ce produit. Soit la cible d\'hématocrite est ambitieuse et demandera plus d\'une administration, soit une valeur est mal saisie.', { dose: n(mlParKg), max: produit.plageMax })}
                </div>
              )}
              <div className="outil-detail">
                <span>{t('Débit de départ')}</span>
                <b>{n(debitDepart)} mL/h</b>
              </div>
              <div className="outil-detail">
                <span>{t('Débit moyen pour finir en {n} h', { n: DUREE_MAX_HEURES })}</span>
                <b>{n(debitMoyen)} mL/h</b>
              </div>
              <ol className="outil-etapes">
                <li><b className="outil-num">1</b><span>{t('{debit} mL/kg/h pendant les 10 à 15 premières minutes, puis augmenter par paliers aux 10 à 15 minutes en l\'absence de réaction.', { debit: decimal(DEBIT_DEPART) })}</span></li>
                <li><b className="outil-num">2</b><span>{t('Ne pas dépasser {n} heures pour une même poche.', { n: DUREE_MAX_HEURES })}</span></li>
              </ol>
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
                    unitePoids === 'lb' && [t('Poids en kg'), `${decimal(parseFloat(poids))} lb ÷ 2,205 = ${poidsTexte} kg`],
                    produit.avecHematocrite
                      ? [t('Volume à transfuser'), `(${decimal(htSouhaite)} − ${decimal(htActuel)}) ÷ ${decimal(htProduit)} × ${VOLUME_SANGUIN[espece]} mL/kg × ${poidsTexte} kg = ${n(volume)} mL`]
                      : [t('Volume à transfuser'), `${dosePlasma} mL/kg × ${poidsTexte} kg = ${n(volume)} mL`],
                    [t('Débit de départ'), `${decimal(DEBIT_DEPART)} mL/kg/h × ${poidsTexte} kg = ${n(debitDepart)} mL/h`],
                    [t('Débit moyen pour finir en {n} h', { n: DUREE_MAX_HEURES }), `${n(volume)} mL ÷ ${DUREE_MAX_HEURES} h = ${n(debitMoyen)} mL/h`],
                  ].filter(Boolean).map(([titre, calculTexte], i) => (
                    <div key={titre} className="demarche-etape">
                      <span className="demarche-num">{i + 1}</span>
                      <div>
                        <p className="demarche-titre">{titre}</p>
                        <p className="demarche-calcul">{calculTexte}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ─── AVANT DE TRANSFUSER ────────────── */}
        <div className="transf-typage">
          <div className="transf-typage-titre">
            <i className="ti ti-test-pipe"></i>
            {t('Avant de transfuser')}
          </div>
          {TYPAGE[espece].map((ligne, i) => (
            <p key={i}>{ligne}</p>
          ))}
        </div>

        {/* ─── BLOCS REPLIÉS ──────────────────── */}
        <div className="outil-section">
          {blocReplie('materiel', 'ti-box', t('Matériel'), (
            <>
              <ul className="transf-liste">
                {MATERIEL_COMMUN.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
              <p className="transf-sous-titre">{t('Gros volumes')}</p>
              <ul className="transf-liste">
                {MATERIEL_GROS.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
              <p className="transf-sous-titre">{t('Petits volumes')}</p>
              <ul className="transf-liste">
                {MATERIEL_PETIT.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
            </>
          ))}

          {blocReplie('procedure', 'ti-list-numbers', t('Procédure'), (
            <>
              <ol className="transf-etapes">
                {ETAPES.map((e, i) => <li key={i}>{e}</li>)}
              </ol>
              <div className="transf-astuce">
                <i className="ti ti-bulb"></i>
                {t('Chez un petit patient à débit lent, purger aussi le prolongateur en T, sinon le produit n\'atteindra pas l\'animal durant le premier palier.')}
              </div>
            </>
          ))}

          {blocReplie('surveillance', 'ti-stethoscope', t('Surveillance'), (
            <ul className="transf-liste">
              {SURVEILLANCE.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          ))}
        </div>

        {/* ─── AVERTISSEMENT ──────────────────── */}
        <div className="calc-avertissement">
          <i className="ti ti-alert-circle"></i>
          {t('Valide toujours avec le vétérinaire responsable avant d\'administrer. Surveiller attentivement les réactions transfusionnelles durant toute la procédure et dans les jours qui suivent.')}
        </div>

      </div>

      <BarreResultat cible={refResultat} etiquette={t('Volume à transfuser')} valeur={volume !== null ? `${n(volume)} mL` : null} />
    </div>
  )
}
