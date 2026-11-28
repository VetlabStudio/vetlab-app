import { useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n'
import { PageGabarit, GroupeGabarit, LigneReference } from '../components/GabaritSection'

const REFERENCES = [
  { id: 'electrodes', label: t('Positionnement des électrodes'), icone: 'ti-plug', route: '/chirurgie/ecg/electrodes', pro: true },
  { id: 'anomalies', label: t('Anomalies courantes'), icone: 'ti-alert-triangle', route: '/chirurgie/ecg/anomalies', pro: true },
]

export default function ChirurgieECG() {
  const navigate = useNavigate()

  return (
    <PageGabarit>
      <GroupeGabarit titre={t('Références')}>
        {REFERENCES.map(r => (
          <LigneReference key={r.id} titre={r.label} icone={r.icone} pro={r.pro} onClick={() => navigate(r.route)} />
        ))}
      </GroupeGabarit>
    </PageGabarit>
  )
}
