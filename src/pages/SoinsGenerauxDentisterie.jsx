import { useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n'
import { PageGabarit, GroupeGabarit, LigneReference } from '../components/GabaritSection'

const SOUS_PAGES = [
  { id: 'charte-chien', label: t('Charte dentaire, chien'), icone: 'ti-dental', route: '/soins-generaux/dentisterie/charte-chien' },
  { id: 'charte-chat', label: t('Charte dentaire, chat'), icone: 'ti-dental', route: '/soins-generaux/dentisterie/charte-chat' },
  { id: 'termes-directionnels', label: t('Termes directionnels'), icone: 'ti-arrows-move', route: '/soins-generaux/dentisterie/termes-directionnels' },
]

export default function SoinsGenerauxDentisterie() {
  const navigate = useNavigate()

  return (
    <PageGabarit>
      <GroupeGabarit titre={t('Références')}>
        {SOUS_PAGES.map(s => (
          <LigneReference key={s.id} titre={s.label} icone={s.icone} onClick={() => navigate(s.route)} />
        ))}
      </GroupeGabarit>
    </PageGabarit>
  )
}
