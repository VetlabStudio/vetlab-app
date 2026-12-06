import { useState, useMemo, useRef } from 'react'
import { t, locale } from '../lib/i18n'
import TiroirEspeces from '../components/TiroirEspeces'
import BarreResultat from '../components/BarreResultat'

const ESPECES = [
  { id: 'chien',   label: t('Chien'),   icone: '/icone-chien.svg' },
  { id: 'chat',    label: t('Chat'),    icone: '/icone-chat.svg' },
  { id: 'lapin',   label: t('Lapin'),   icone: '/icone-lapin.svg' },
  { id: 'cheval',  label: t('Cheval'),  icone: '/icone-cheval.svg' },
  { id: 'vache',   label: t('Vache'),   icone: '/icone-vache.svg' },
  { id: 'mouton',  label: t('Mouton'),  icone: '/icone-mouton.svg' },
  { id: 'chevre',  label: t('Chèvre'),  icone: '/icone-chevre.svg' },
  { id: 'lama',    label: t('Lama'),    icone: '/icone-lama.svg' },
  { id: 'cochon',  label: t('Cochon'),  icone: '/icone-cochon.svg' },
  { id: 'furet',   label: t('Furet'),   icone: '/icone-furet.svg' },
  { id: 'rat',     label: 'Rat',     icone: '/icone-rongeurs.svg' },
  { id: 'souris',  label: t('Souris'),  icone: '/icone-rongeurs.svg' },
  { id: 'hamster', label: t('Hamster'), icone: '/icone-hamster.svg' },
]

const INFO_GESTATION = {
  chien: {
    dureeMin: 58, dureeMax: 68, dureeMoyenne: 63,
    cycle: t("Monoœstrale non saisonnière : la chienne cycle environ deux fois par an, avec une longue période d'anœstrus entre deux chaleurs. L'ovulation survient peu après le pic de LH, généralement 1 à 2 jours après le début des chaleurs comportementales."),
  },
  chat: {
    dureeMin: 60, dureeMax: 69, dureeMoyenne: 63,
    cycle: t("Polyoestrus saisonnier avec ovulation induite par l'accouplement. En l'absence de saillie, la chatte revient en chaleurs tous les 14 à 21 jours durant la saison de reproduction."),
  },
  lapin: {
    dureeMin: 30, dureeMax: 32, dureeMoyenne: 31,
    cycle: t("Polyoestrus avec ovulation induite par l'accouplement (pas de cycle œstral fixe). La lapine peut être réceptive presque en continu et ovule environ 10 heures après la saillie."),
  },
  cheval: {
    dureeMin: 320, dureeMax: 346, dureeMoyenne: 335,
    cycle: t("Polyoestrus saisonnier (saison de reproduction au printemps/été selon la photopériode). Cycle œstral d'environ 21 jours, avec des chaleurs durant 5 à 7 jours."),
  },
  vache: {
    dureeMin: 271, dureeMax: 291, dureeMoyenne: 280,
    cycle: t("Polyoestrus non saisonnier. Cycle œstral d'environ 21 jours (18 à 24 jours), avec des chaleurs durant 12 à 18 heures."),
  },
  mouton: {
    dureeMin: 143, dureeMax: 151, dureeMoyenne: 147,
    cycle: t("Polyoestrus saisonnier (jours courts à l'automne). Cycle œstral d'environ 17 jours, avec des chaleurs durant 24 à 36 heures."),
  },
  chevre: {
    dureeMin: 145, dureeMax: 155, dureeMoyenne: 149,
    cycle: t("Polyoestrus saisonnier (jours courts à l'automne). Cycle œstral d'environ 21 jours, avec des chaleurs durant 24 à 48 heures."),
  },
  lama: {
    dureeMin: 335, dureeMax: 365, dureeMoyenne: 350,
    cycle: t("Polyoestrus avec ovulation induite par l'accouplement. Pas de cycle œstral fixe : la femelle peut être réceptive presque en permanence, avec un nouveau follicule dominant environ tous les 8 à 12 jours."),
  },
  cochon: {
    dureeMin: 112, dureeMax: 115, dureeMoyenne: 114,
    cycle: t("Polyoestrus non saisonnier (« 3 mois, 3 semaines et 3 jours »). Cycle œstral d'environ 21 jours, avec des chaleurs durant 2 à 3 jours."),
  },
  furet: {
    dureeMin: 41, dureeMax: 43, dureeMoyenne: 42,
    cycle: t("Polyoestrus saisonnier avec ovulation induite par l'accouplement. En l'absence de saillie, la femelle peut rester en chaleurs prolongées, ce qui comporte un risque d'aplasie médullaire liée à l'œstrogène."),
  },
  rat: {
    dureeMin: 21, dureeMax: 23, dureeMoyenne: 22,
    cycle: t("Polyoestrus non saisonnier. Cycle œstral très court, d'environ 4 à 5 jours."),
  },
  souris: {
    dureeMin: 19, dureeMax: 21, dureeMoyenne: 20,
    cycle: t("Polyoestrus non saisonnier. Cycle œstral très court, d'environ 4 à 5 jours."),
  },
  hamster: {
    dureeMin: 16, dureeMax: 18, dureeMoyenne: 17,
    cycle: t("Polyoestrus non saisonnier. Cycle œstral très court et régulier, d'environ 4 jours."),
  },
}

function ajouterJours(date, jours) {
  const [annee, mois, jour] = typeof date === 'string'
    ? date.split('-').map(Number)
    : [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  const d = new Date(annee, mois - 1, jour)
  d.setDate(d.getDate() + jours)
  return d
}

function formaterDate(date) {
  return date.toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

// Date courte pour la barre du bas : « 12 décembre 2026 ».
function formaterDateCourte(date) {
  return date.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' })
}

export default function DateMiseBas() {
  const [espece, setEspece] = useState('chien')
  const [dateAccouplement, setDateAccouplement] = useState('')
  const [popupEspece, setPopupEspece] = useState(false)
  const refResultat = useRef(null)

  const info = INFO_GESTATION[espece]
  const especeChoisie = ESPECES.find(e => e.id === espece)

  const dateValide = useMemo(() => {
    if (!dateAccouplement) return true
    const [a] = dateAccouplement.split('-').map(Number)
    return a >= 2000 && a <= 2100
  }, [dateAccouplement])

  const dates = useMemo(() => {
    if (!dateAccouplement || !dateValide) return null
    const [a, m, j] = dateAccouplement.split('-').map(Number)
    const base = new Date(a, m - 1, j)
    return {
      tot:     ajouterJours(base, info.dureeMin),
      moyenne: ajouterJours(base, info.dureeMoyenne),
      tard:    ajouterJours(base, info.dureeMax),
    }
  }, [dateAccouplement, info, dateValide])

  return (
    <div className="page-calculateurs outil-page">
      <div className="outil">

        {/* ─── PATIENT ────────────────────────── */}
        <div className="fluido-carte outil-carte">
          <div className="outil-ligne">
            <span className="outil-etiquette">{t('Espèce')}</span>
            <button type="button" className="outil-choix" onClick={() => setPopupEspece(true)}>
              <img src={especeChoisie.icone} alt="" />
              <span>{especeChoisie.label}</span>
              <i className="ti ti-chevron-down" aria-hidden="true"></i>
            </button>
          </div>
          <p className="outil-sous">
            {t('Durée de gestation :')} <strong>{t('{min}–{max} jours', { min: info.dureeMin, max: info.dureeMax })}</strong>{t(', en moyenne')} <strong>{t('{n} jours', { n: info.dureeMoyenne })}</strong>
          </p>

          <div className="outil-sep"></div>

          <div className="outil-ligne">
            <label htmlFor="mb-date">{t('Date de l\'accouplement')}</label>
            <div className="fluido-poids-champ outil-champ--date">
              <input
                id="mb-date"
                type="date"
                value={dateAccouplement}
                onChange={e => setDateAccouplement(e.target.value)}
              />
            </div>
          </div>
          {dateAccouplement && !dateValide && (
            <p className="outil-alerte">
              <i className="ti ti-alert-circle" aria-hidden="true"></i>
              {t('Date invalide — vérifiez l\'année saisie.')}
            </p>
          )}
        </div>

        {/* ─── RÉSULTAT ───────────────────────── */}
        {dates && (
          <section className="outil-section" aria-labelledby="mb-resultat">
            <h2 id="mb-resultat" className="fluido-section-entete">{t('Dates estimées de mise bas')}</h2>
            <div className="fluido-carte outil-resultat" ref={refResultat} aria-live="polite">
              <span className="fluido-etiquette">{t('Date moyenne ({n} jours)', { n: info.dureeMoyenne })}</span>
              <strong className="fluido-entretien-valeur outil-valeur--texte">{formaterDate(dates.moyenne)}</strong>
              <div className="outil-detail">
                <span className="mb-point"><i style={{ background: '#4caf50' }}></i>{t('Date précoce ({n} jours)', { n: info.dureeMin })}</span>
                <b>{formaterDateCourte(dates.tot)}</b>
              </div>
              <div className="outil-detail">
                <span className="mb-point"><i style={{ background: '#e57373' }}></i>{t('Date tardive ({n} jours)', { n: info.dureeMax })}</span>
                <b>{formaterDateCourte(dates.tard)}</b>
              </div>
            </div>
          </section>
        )}

        {/* ─── CYCLE / ŒSTRUS ───────────────────── */}
        <section className="outil-section" aria-labelledby="mb-cycle">
          <h2 id="mb-cycle" className="fluido-section-entete">{t('Cycle et œstrus')} - {especeChoisie.label}</h2>
          <div className="fluido-carte outil-carte">
            <p className="outil-texte">{info.cycle}</p>
          </div>
        </section>

        {/* ─── AVERTISSEMENT ──────────────────── */}
        <div className="calc-avertissement">
          <i className="ti ti-alert-circle"></i>
          {t('Ces dates sont des estimations basées sur la date d\'accouplement. Un suivi vétérinaire régulier est indispensable pour une datation précise.')}
        </div>

      </div>

      <BarreResultat
        cible={refResultat}
        etiquette={t('Date moyenne de mise bas')}
        valeur={dates ? formaterDateCourte(dates.moyenne) : null}
      />

      {popupEspece && (
        <TiroirEspeces
          options={ESPECES}
          valeur={espece}
          onChange={setEspece}
          onFermer={() => setPopupEspece(false)}
        />
      )}

    </div>
  )
}
