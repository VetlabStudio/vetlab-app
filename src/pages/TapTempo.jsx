import { useState, useRef } from 'react'
import { t } from '../lib/i18n'

const RESET_DELAI = 3000 // ms sans tap avant de recommencer
const MAX_TAPS = 8 // nombre d'intervalles utilisés pour la moyenne

export default function TapTempo() {
  const [bpm, setBpm] = useState(null)
  const [nbTaps, setNbTaps] = useState(0)
  const tapsRef = useRef([])

  function tap() {
    const maintenant = Date.now()
    const derniers = tapsRef.current

    if (derniers.length && maintenant - derniers[derniers.length - 1] > RESET_DELAI) {
      derniers.length = 0
    }

    derniers.push(maintenant)
    if (derniers.length > MAX_TAPS + 1) derniers.shift()

    setNbTaps(derniers.length)

    if (derniers.length >= 2) {
      const intervalles = []
      for (let i = 1; i < derniers.length; i++) {
        intervalles.push(derniers[i] - derniers[i - 1])
      }
      const moyenne = intervalles.reduce((a, b) => a + b, 0) / intervalles.length
      setBpm(Math.round(60000 / moyenne))
    }
  }

  function reinitialiser() {
    tapsRef.current = []
    setNbTaps(0)
    setBpm(null)
  }

  return (
    <div className="page-calculateurs outil-page">
      <div className="outil">

        <div className="fluido-carte outil-resultat tempo-carte" aria-live="polite">
          <span className="fluido-etiquette">{t('Fréquence estimée')}</span>
          <strong className="fluido-entretien-valeur tempo-valeur">{bpm ?? '—'} <span>{t('battements / min')}</span></strong>
          <p className="outil-note">{nbTaps > 0 ? `${nbTaps} tap${nbTaps > 1 ? 's' : ''}` : t('En attente du premier tap')}</p>
        </div>

        <button className="tempo-btn" onClick={tap}>
          <i className="ti ti-hand-finger"></i>
          <span>Tap</span>
        </button>

        <button type="button" className="outil-ajout tempo-reset" onClick={reinitialiser} disabled={nbTaps === 0}>
          <i className="ti ti-refresh" aria-hidden="true"></i>{t('Réinitialiser')}
        </button>

        <div className="calc-avertissement">
          <i className="ti ti-info-circle"></i>
          {t('Appuyez sur Tap au rythme des battements pour obtenir une estimation du nombre de battements par minute.')}
        </div>

      </div>
    </div>
  )
}
