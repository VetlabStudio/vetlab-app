import { useEffect, useRef, useState } from 'react'
import { t } from '../lib/i18n'

/* Minuteur d'une étape de protocole.
   - L'écran reste allumé pendant le décompte : un téléphone verrouillé
     met la page en pause et le bip ne partirait pas.
   - À la fin : trois bips et une vibration (Android), répétés toutes
     les 3 secondes jusqu'à ce qu'on touche « Terminé » (au plus 6 fois).
   - Le son est préparé au toucher de « Minuteur » (iPhone : un son doit
     partir d'un geste) et passe en mode lecture pour sonner aussi
     quand l'iPhone est en mode silencieux. */

const REPETITIONS = 6
const INTERVALLE_SONNERIE = 3000

function bips(audio) {
  try {
    if (audio) {
      const debut = audio.currentTime
      for (const decalage of [0, 0.35, 0.7]) {
        const osc = audio.createOscillator()
        const gain = audio.createGain()
        osc.frequency.value = 880
        osc.connect(gain)
        gain.connect(audio.destination)
        gain.gain.setValueAtTime(0.0001, debut + decalage)
        gain.gain.exponentialRampToValueAtTime(0.35, debut + decalage + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, debut + decalage + 0.25)
        osc.start(debut + decalage)
        osc.stop(debut + decalage + 0.3)
      }
    }
  } catch { /* son indisponible */ }
  try { navigator.vibrate?.([200, 100, 200, 100, 200]) } catch { /* vibration indisponible */ }
}

// Safari : « playback » fait sonner malgré le mode silencieux ; « auto » rend la main.
function sessionAudio(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = type } catch { /* non pris en charge */ }
}

const minSec = ms => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Minuteur({ minutes }) {
  const [fin, setFin] = useState(null)       // heure de fin pendant le décompte
  const [reste, setReste] = useState(0)      // millisecondes restantes
  const [termine, setTermine] = useState(false)
  const audio = useRef(null)
  const verrouEcran = useRef(null)
  const sonnerie = useRef(null)

  function relacherEcran() {
    verrouEcran.current?.release?.().catch(() => {})
    verrouEcran.current = null
  }
  function arreterSonnerie() {
    clearInterval(sonnerie.current)
    sonnerie.current = null
    sessionAudio('auto')
  }

  useEffect(() => {
    if (!fin) return
    const id = setInterval(() => {
      const r = Math.max(0, fin - Date.now())
      setReste(r)
      if (r > 0) return
      setFin(null)
      setTermine(true)
      relacherEcran()
      sessionAudio('playback')
      bips(audio.current)
      let sonne = 1
      sonnerie.current = setInterval(() => {
        if (sonne >= REPETITIONS) { arreterSonnerie(); return }
        sonne += 1
        bips(audio.current)
      }, INTERVALLE_SONNERIE)
    }, 250)
    return () => clearInterval(id)
  }, [fin])

  // En quittant la page : plus de son, écran libéré.
  useEffect(() => () => {
    clearInterval(sonnerie.current)
    sessionAudio('auto')
    verrouEcran.current?.release?.().catch(() => {})
    audio.current?.close?.().catch(() => {})
  }, [])

  async function demarrer() {
    try {
      const Contexte = window.AudioContext || window.webkitAudioContext
      if (Contexte && !audio.current) audio.current = new Contexte()
      audio.current?.resume?.()
    } catch { /* son indisponible */ }
    arreterSonnerie()
    setTermine(false)
    setReste(minutes * 60000)
    setFin(Date.now() + minutes * 60000)
    try { verrouEcran.current = await navigator.wakeLock?.request('screen') } catch { /* refusé : l'écran peut s'éteindre */ }
  }

  function arreter() {
    setFin(null)
    relacherEcran()
  }

  function fermer() {
    arreterSonnerie()
    setTermine(false)
  }

  if (fin) {
    return (
      <div className="minuteur minuteur--actif" role="timer" aria-live="off">
        <i className="ti ti-clock" aria-hidden="true"></i>
        <span className="minuteur-temps">{minSec(reste)}</span>
        <button type="button" className="minuteur-arreter" onClick={arreter}>{t('Arrêter')}</button>
      </div>
    )
  }
  if (termine) {
    return (
      <button type="button" className="minuteur minuteur--termine" onClick={fermer}>
        <i className="ti ti-bell-ringing" aria-hidden="true"></i>
        {t('Terminé')}
      </button>
    )
  }
  return (
    <button type="button" className="minuteur" onClick={demarrer}>
      <i className="ti ti-clock" aria-hidden="true"></i>
      {t('Minuteur {n} min', { n: minutes })}
    </button>
  )
}
