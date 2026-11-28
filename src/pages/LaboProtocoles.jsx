import { useState, useEffect, useContext } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { TitreContext } from '../context/NavigationContext'
import { useProfil } from '../context/ProfilContext'
import PopupPro from '../components/PopupPro'
import { t, enLangue } from '../lib/i18n'
import { PageGabarit, GroupeGabarit, ActionGabarit, LigneProcedure } from '../components/GabaritSection'

export default function LaboProtocoles() {
  const navigate = useNavigate()
  const { categorieId } = useParams()
  const [protocoles, setProtocoles] = useState([])
  const [loading, setLoading] = useState(true)
  const { setTitreCustom } = useContext(TitreContext)
  const [showProMsg, setShowProMsg] = useState(false)
  const { estPro, estEquipe, teamId, roleEquipe } = useProfil()

  /* Rechargé quand le profil arrive (clinique) ; « actif » écarte la
     réponse d'un chargement devenu périmé. */
  useEffect(() => {
    let actif = true
    async function chargerDonnees() {
      const { data: { user } } = await supabase.auth.getUser()

      const [{ data: cat }, { data: protos }, { data: protosPersonnel }] = await Promise.all([
        supabase.from('labo_categories').select('*').eq('id', categorieId).single(),
        supabase.from('labo_protocoles').select('*').eq('categorie_id', categorieId).order('ordre'),
        // Protocoles personnels : créés par cet utilisateur, sans association à une équipe
        supabase.from('labo_protocoles_user').select('*').eq('user_id', user.id).is('equipe_id', null).eq('categorie_id', categorieId).order('ordre'),
      ])

      // Protocoles d'équipe : partagés avec toute l'équipe (visibles par tous les membres)
      let protosEquipe = []
      if (estEquipe && teamId) {
        const { data } = await supabase
          .from('labo_protocoles_user')
          .select('*')
          .eq('equipe_id', teamId)
          .eq('categorie_id', categorieId)
          .order('ordre')
        protosEquipe = data || []
      }

      if (!actif) return
      if (cat?.nom) setTitreCustom(enLangue(cat, ['nom']).nom)
      setProtocoles([
        ...(protos || []).map(p => ({ ...enLangue(p, ['titre']), type: 'base' })),
        ...(protosPersonnel || []).map(p => ({ ...p, type: 'user', badge: 'personnel' })),
        ...protosEquipe.map(p => ({ ...p, type: 'user', badge: 'equipe' })),
      ])
      setLoading(false)
    }
    chargerDonnees()
    return () => {
      actif = false
      setTitreCustom('')
    }
  }, [categorieId, estEquipe, teamId, setTitreCustom])

  // Seuls les admins/propriétaires peuvent créer des protocoles en mode équipe
  const peutAjouter = estEquipe
    ? (roleEquipe === 'admin' || roleEquipe === 'proprietaire')
    : estPro

  if (loading) return <div className="admin-loading">{t('Chargement...')}</div>

  const action = peutAjouter
    ? <ActionGabarit texte={t('Ajouter un protocole')} onClick={() => navigate(`/labo/nouveau?categorie=${categorieId}`)} />
    : !estEquipe && <ActionGabarit texte={t('Ajouter un protocole')} pro proToujours onClick={() => setShowProMsg(true)} />

  return (
    <PageGabarit>
      <GroupeGabarit titre={t('Procédures de laboratoire')} action={action}>
        {protocoles.map(p => (
          <LigneProcedure
            key={p.id}
            titre={p.titre}
            domaine="bleu"
            onClick={() => navigate(`/labo/protocole/${p.id}?type=${p.type}`)}
            badge={p.badge === 'equipe'
              ? <span className="gabarit-pastille">{t('Équipe')}</span>
              : p.badge === 'personnel' && <span className="gabarit-pastille gabarit-pastille--perso">{t('Personnel')}</span>}
          />
        ))}
        {protocoles.length === 0 && (
          <p className="admin-vide">{t('Aucun protocole dans cette catégorie.')}</p>
        )}
      </GroupeGabarit>

      {showProMsg && <PopupPro onClose={() => setShowProMsg(false)} />}
    </PageGabarit>
  )
}
