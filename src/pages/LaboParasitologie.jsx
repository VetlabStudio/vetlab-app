import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useProfil } from '../context/ProfilContext'
import PopupPro from '../components/PopupPro'
import { t, enLangue } from '../lib/i18n'
import { PageGabarit, GroupeGabarit, ActionGabarit, LigneProcedure, LigneReference } from '../components/GabaritSection'
import { SECTIONS_LABO } from '../data/sectionsLabo'

const CATEGORIE_ID = '2e0222f2-5733-4d01-bc99-8c380bec5abe'

const { references: REFERENCES, domaine: DOMAINE } = SECTIONS_LABO[CATEGORIE_ID]

export default function LaboParasitologie() {
  const navigate = useNavigate()
  const [protocoles, setProtocoles] = useState([])
  const [loading, setLoading] = useState(true)
  const [showProMsg, setShowProMsg] = useState(false)
  const { estPro, lectureSeule } = useProfil()

  // L'affichage démarre déjà en chargement (loading vaut true).
  useEffect(() => {
    async function chargerProtocoles() {
      const { data: { user } } = await supabase.auth.getUser()

      const [{ data: protos }, { data: protosUser }] = await Promise.all([
        supabase.from('labo_protocoles').select('*').eq('categorie_id', CATEGORIE_ID).order('ordre'),
        supabase.from('labo_protocoles_user').select('*').eq('user_id', user.id).eq('categorie_id', CATEGORIE_ID).order('ordre'),
      ])

      const protosBaseIds = (protosUser || []).map(p => p.protocole_base_id).filter(Boolean)
      setProtocoles([
        ...(protos || []).filter(p => !protosBaseIds.includes(p.id)).map(p => ({ ...enLangue(p, ['titre']), type: 'base' })),
        ...(protosUser || []).map(p => ({ ...p, type: 'user' })),
      ])
      setLoading(false)
    }
    chargerProtocoles()
  }, [])

  return (
    <PageGabarit>

      <GroupeGabarit
        titre={t('Procédures de laboratoire')}
        action={!lectureSeule && (
          // Un membre de la clinique consulte les protocoles sans en ajouter.
          <ActionGabarit
            texte={t('Ajouter un protocole')}
            pro
            onClick={() => estPro ? navigate(`/labo/nouveau?categorie=${CATEGORIE_ID}`) : setShowProMsg(true)}
          />
        )}
      >
        {loading ? (
          <div className="admin-loading">{t('Chargement...')}</div>
        ) : protocoles.length === 0 ? (
          <p className="admin-vide">{t('Aucun protocole dans cette catégorie.')}</p>
        ) : (
          protocoles.map(p => (
            <LigneProcedure
              key={p.id}
              titre={p.titre}
              domaine={DOMAINE}
              onClick={() => navigate(`/labo/protocole/${p.id}?type=${p.type}`)}
            />
          ))
        )}
      </GroupeGabarit>

      <GroupeGabarit titre={t('Références')}>
        {REFERENCES.map(r => (
          <LigneReference
            key={r.id}
            titre={r.label}
            icone={r.icone}
            svg={r.svg}
            pro={r.pro}
            onClick={() => navigate(r.route)}
          />
        ))}
      </GroupeGabarit>

      {showProMsg && <PopupPro onClose={() => setShowProMsg(false)} />}
    </PageGabarit>
  )
}
