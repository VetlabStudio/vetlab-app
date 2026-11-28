import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useProfil } from '../context/ProfilContext'
import { t } from '../lib/i18n'
import { ChampAttention, ChampMinuteur } from '../components/ChampsEtape'

export default function LaboNouveauProtocole() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { estEquipe, roleEquipe, teamId } = useProfil()
  const peutModifier = !estEquipe || roleEquipe === 'admin' || roleEquipe === 'proprietaire'

  useEffect(() => {
    if (!peutModifier) navigate(-1)
  }, [peutModifier, navigate])
  const categorieId = searchParams.get('categorie')

  const [titre, setTitre] = useState('')
  const [materiel, setMateriel] = useState([''])
  const [etapes, setEtapes] = useState(() => [
    { id: Date.now(), titre: '', description: '', attention: '', minuteur: 0 },
  ])
  const [sauvegarde, setSauvegarde] = useState(false)

  // ─── MATÉRIEL ─────────────────────────────────
  function ajouterMateriel() {
    setMateriel(prev => [...prev, ''])
  }

  function modifierMateriel(index, valeur) {
    setMateriel(prev => prev.map((m, i) => i === index ? valeur : m))
  }

  function supprimerMateriel(index) {
    setMateriel(prev => prev.filter((_, i) => i !== index))
  }

  // ─── ÉTAPES ───────────────────────────────────
  function ajouterEtape() {
    setEtapes(prev => [...prev, {
      id: Date.now(),
      titre: '',
      description: '',
      attention: '',
      minuteur: 0,
    }])
  }

  function supprimerEtape(id) {
    setEtapes(prev => prev.filter(e => e.id !== id))
  }

  function modifierEtape(id, champ, valeur) {
    setEtapes(prev => prev.map(e => e.id === id ? { ...e, [champ]: valeur } : e))
  }

  // ─── SAUVEGARDER ──────────────────────────────
  async function sauvegarder() {
    if (!titre.trim()) return
    setSauvegarde(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()

      const payload = {
        user_id: user.id,
        categorie_id: categorieId,
        titre: titre.trim(),
        description: materiel.filter(m => m.trim()).join('\n'),
      }
      if (estEquipe && teamId) payload.equipe_id = teamId

      const { data: proto } = await supabase
        .from('labo_protocoles_user')
        .insert(payload)
        .select()
        .single()

      if (proto) {
        for (let i = 0; i < etapes.length; i++) {
          await supabase.from('labo_etapes_user_custom').insert({
            protocole_user_id: proto.id,
            ordre: i,
            titre: etapes[i].titre,
            description: etapes[i].description,
            attention: etapes[i].attention?.trim() || null,
            minuteur: etapes[i].minuteur || 0,
            visible: true,
          })
        }
        navigate(`/labo/protocole/${proto.id}?type=user`, { replace: true })
      }
    } catch (err) {
      console.error('Erreur sauvegarde:', err)
    } finally {
      setSauvegarde(false)
    }
  }

  return (
    <div className="page-calculateurs">
      <div className="calc-form">

        {/* ─── TITRE ──────────────────────────── */}
        <div className="champ">
          <label>{t('Titre du protocole')}</label>
          <div className="champ-input">
            <input
              type="text"
              value={titre}
              onChange={e => setTitre(e.target.value)}
              placeholder={t('Ex: Coprologie par flottation')}
            />
          </div>
        </div>

        {/* ─── MATÉRIEL ───────────────────────── */}
<div className="champ">
  <label>{t('Liste de matériel')}</label>
  <div className="labo-materiel-liste">
    {materiel.map((item, index) => (
      <div key={index} className="labo-materiel-item">
        <span className="labo-materiel-puce">•</span>
        <input
          type="text"
          className="labo-materiel-input"
          value={item}
          onChange={e => modifierMateriel(index, e.target.value)}
          placeholder={`Item ${index + 1}`}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); ajouterMateriel() }
          }}
        />
        {materiel.length > 1 && (
          <button className="labo-btn-supprimer" onClick={() => supprimerMateriel(index)}>
            <i className="ti ti-trash"></i>
          </button>
        )}
      </div>
    ))}
  </div>
  <button className="labo-btn-ajouter-etape" onClick={ajouterMateriel}>
    <i className="ti ti-plus"></i> {t('Ajouter un item')}
  </button>
</div>

        {/* ─── ÉTAPES ─────────────────────────── */}
        <div className="labo-nouveau-etapes">
          {etapes.map((etape, index) => (
            <div key={etape.id} className="labo-nouveau-etape">

              {/* Header */}
              <div className="labo-nouveau-etape-header">
                <span className="labo-nouveau-etape-num">{t('Étape {n}', { n: index + 1 })}</span>
                {etapes.length > 1 && (
                  <button className="labo-btn-supprimer" onClick={() => supprimerEtape(etape.id)}>
                    <i className="ti ti-trash"></i>
                  </button>
                )}
              </div>

              {/* Titre étape */}
              <div className="champ" style={{ padding: '0 14px' }}>
                <label>{t('Titre')}</label>
                <div className="champ-input">
                  <input
                    type="text"
                    value={etape.titre}
                    onChange={e => modifierEtape(etape.id, 'titre', e.target.value)}
                    placeholder={t('Titre de l\'étape')}
                  />
                </div>
              </div>

              {/* Description étape */}
              <div className="champ" style={{ padding: '0 14px 14px' }}>
                <label>{t('Description')}</label>
                <textarea
                  className="labo-etape-desc-input"
                  value={etape.description}
                  onChange={e => modifierEtape(etape.id, 'description', e.target.value)}
                  placeholder={t('Description de l\'étape...')}
                  rows={3}
                  style={{ width: '100%', margin: 0 }}
                />
              </div>

              <div className="champs-etape">
                <ChampAttention valeur={etape.attention} onChange={v => modifierEtape(etape.id, 'attention', v)} />
                <ChampMinuteur valeur={etape.minuteur} onChange={n => modifierEtape(etape.id, 'minuteur', n)} />
              </div>

            </div>
          ))}
        </div>

        {/* Bouton ajouter étape */}
        <button className="labo-btn-ajouter-etape" onClick={ajouterEtape}>
          <i className="ti ti-plus"></i> {t('Ajouter une étape')}
        </button>

        {/* Bouton sauvegarder */}
        <button
          className="labo-btn-primary"
          onClick={sauvegarder}
          disabled={sauvegarde || !titre.trim()}
          style={{ width: '100%', padding: '14px' }}
        >
          {sauvegarde ? 'Sauvegarde...' : t('Créer le protocole')}
        </button>

      </div>
    </div>
  )
}
