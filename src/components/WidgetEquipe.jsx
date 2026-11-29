import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProfil } from '../context/ProfilContext'
import { chargerResumeEquipe } from '../lib/equipe'
import { t, tn } from '../lib/i18n'

/* Widget de la clinique sur l'accueil (forfait Équipe seulement), sous la
   recherche : messages nouveaux au babillard et tâches à faire. Quand il
   n'y a rien, il le dit simplement, sans gros zéro. */
export default function WidgetEquipe({ nomClinique }) {
  const { estEquipe, teamId } = useProfil()
  const navigate = useNavigate()
  const [resume, setResume] = useState(null)

  useEffect(() => {
    if (!estEquipe || !teamId) return
    let actif = true
    chargerResumeEquipe(teamId).then(r => { if (actif) setResume(r) }).catch(() => {})
    return () => { actif = false }
  }, [estEquipe, teamId])

  if (!estEquipe) return null
  const r = resume || { nouveaux: 0, aFaire: 0, pourToi: 0, enRetard: 0 }

  return (
    <section className="weq" aria-label={t('Ma clinique')}>
      <button type="button" className="weq-tete" onClick={() => navigate('/equipe')}>
        <span className="weq-forfait"><i className="ti ti-users" aria-hidden="true"></i>{t('Équipe')}</span>
        <span className="weq-nom">{nomClinique || t('Ma clinique')}</span>
        <i className="ti ti-chevron-right" aria-hidden="true"></i>
      </button>

      <div className="weq-tuiles">
        <button type="button" className="weq-tuile" onClick={() => navigate('/equipe?tab=babillard')}>
          <i className="ti ti-pin" aria-hidden="true"></i>
          {r.nouveaux > 0 ? (
            <span className="weq-texte">
              <b>{r.nouveaux}</b>
              <span>{tn(r.nouveaux, 'nouveau message', 'nouveaux messages')}</span>
            </span>
          ) : (
            <span className="weq-texte weq-texte--calme">{t('Aucun nouveau message')}</span>
          )}
          {r.nouveaux > 0 && <span className="weq-point" aria-hidden="true"></span>}
        </button>

        <button type="button" className="weq-tuile" onClick={() => navigate('/equipe?tab=taches')}>
          <i className="ti ti-checklist" aria-hidden="true"></i>
          {r.aFaire > 0 ? (
            <span className="weq-texte">
              <b>{r.aFaire}</b>
              <span>
                {t('à faire')}
                {r.pourToi > 0 && <> · {t('{n} pour toi', { n: r.pourToi })}</>}
              </span>
              {r.enRetard > 0 && <span className="weq-retard">{tn(r.enRetard, '{n} en retard', '{n} en retard')}</span>}
            </span>
          ) : (
            <span className="weq-texte weq-texte--calme">{t('Rien à faire')}</span>
          )}
        </button>
      </div>
    </section>
  )
}
