import { useState, useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useContext } from 'react'
import { TitreContext } from '../context/NavigationContext'
import { useProfil } from '../context/ProfilContext'
import PopupPro from '../components/PopupPro'
import SignalerErreur from '../components/SignalerErreur'
import { t, tn, enAnglais, enLangue } from '../lib/i18n'
import BadgePro from '../components/BadgePro'
import Minuteur from '../components/Minuteur'
import { GroupeGabarit, LigneReference } from '../components/GabaritSection'
import { SECTIONS_LABO, SECTION_LABO_DEFAUT } from '../data/sectionsLabo'
import { minuteurEtape, minuteurInitial, contenuEtape } from '../lib/etapes'
import EditeurProtocole from '../components/EditeurProtocole'

/* Cases cochées (matériel, étapes faites), gardées le temps de la
   session de l'app : on peut aller voir une référence et revenir. */
function lireCoches(cle) {
  try { return JSON.parse(sessionStorage.getItem(cle)) || {} } catch { return {} }
}

export default function LaboProtocoleDetail() {
  const navigate = useNavigate()
  const { protocoleId } = useParams()
  const [searchParams] = useSearchParams()
  const type = searchParams.get('type') || 'base'

  const [protocole, setProtocole] = useState(null)
  const [etapes, setEtapes] = useState([])
  const [materiel, setMateriel] = useState([])
  const [loading, setLoading] = useState(true)
  const [modeEdit, setModeEdit] = useState(false)
  const [etapesRetirees, setEtapesRetirees] = useState([])
  const { setTitreCustom } = useContext(TitreContext)
  const [showProMsg, setShowProMsg] = useState(false)
  const { estPro, roleEquipe, estEquipe, teamId } = useProfil()
  /* En mode équipe, le propriétaire et les admins personnalisent pour
     toute la clinique ; sinon, la copie est personnelle. */
  const pourClinique = !!(estEquipe && teamId && (roleEquipe === 'admin' || roleEquipe === 'proprietaire'))
  const [showConfirmSupprimer, setShowConfirmSupprimer] = useState(false)

  // Incrémenté pour relire le protocole (après un enregistrement ou une annulation).
  const [version, setVersion] = useState(0)
  const [toutVoir, setToutVoir] = useState(false)
  const [toutesCoches, setToutesCoches] = useState({})

  /* « actif » écarte la réponse d'un chargement devenu périmé.
     L'affichage démarre déjà en chargement ; recharger() le remet. */
  useEffect(() => {
    let actif = true
    async function chargerDonnees() {
      const { data: { user } } = await supabase.auth.getUser()

      if (type === 'user') {
        const [{ data: proto }, { data: etapesData }] = await Promise.all([
          supabase.from('labo_protocoles_user').select('*').eq('id', protocoleId).single(),
          supabase.from('labo_etapes_user_custom').select('*').eq('protocole_user_id', protocoleId).order('ordre'),
        ])
        if (!actif) return
        setProtocole(proto)
        setEtapes(etapesData || [])
        if (proto?.titre) setTitreCustom(proto.titre)
        // Charger le matériel depuis description
        if (proto?.description) {
          setMateriel(proto.description.split('\n').filter(m => m.trim()))
        } else {
          setMateriel([''])
        }
      } else {
        const { data: protoBrut } = await supabase
          .from('labo_protocoles').select('*').eq('id', protocoleId).single()
        const proto = enLangue(protoBrut, ['titre', 'description'])

        const { data: etapesBase } = await supabase
          .from('labo_etapes').select('*').eq('protocole_id', protocoleId).order('ordre')

        const { data: userMods } = await supabase
          .from('labo_etapes_user')
          .select('*')
          .eq('user_id', user.id)
          .eq('protocole_id', protocoleId)

        const etapesFusionnees = (etapesBase || []).map(base => {
          const e = enLangue(base, ['titre', 'description', 'attention'])
          const mod = (userMods || []).find(m => m.etape_id === e.id)
          return {
            ...e,
            visible: mod ? mod.visible : e.visible,
            ordre: mod ? mod.ordre : e.ordre,
            description: mod?.description || e.description,
            mod_id: mod?.id,
          }
        }).sort((a, b) => a.ordre - b.ordre)

        if (!actif) return
        setProtocole(proto)
        if (proto?.titre) setTitreCustom(proto.titre)
        setEtapes(etapesFusionnees)
        if (proto?.description) {
          setMateriel(proto.description.split('\n').filter(m => m.trim()))
        } else {
          setMateriel([''])
        }
      }
      setLoading(false)
    }
    chargerDonnees()
    return () => { actif = false }
  }, [protocoleId, type, version, setTitreCustom])

  useEffect(() => {
    return () => setTitreCustom('')
  }, [setTitreCustom])

  const cleCoches = `adjuvet_protocole:${type}:${protocoleId}`
  const coches = toutesCoches[cleCoches] ?? lireCoches(cleCoches)
  function enregistrerCoches(nouvelles) {
    setToutesCoches(prev => ({ ...prev, [cleCoches]: nouvelles }))
    try { sessionStorage.setItem(cleCoches, JSON.stringify(nouvelles)) } catch { /* stockage indisponible */ }
  }
  function basculer(liste, id) {
    const actuelles = new Set(coches[liste] || [])
    if (actuelles.has(id)) actuelles.delete(id)
    else actuelles.add(id)
    enregistrerCoches({ ...coches, [liste]: [...actuelles] })
  }

  // Le minuteur affiché devient un réglage visible et modifiable.
  function passerEnEdition() {
    setEtapes(prev => prev.map(e => ({ ...e, minuteur: minuteurInitial(e) })))
    setEtapesRetirees([])
    setModeEdit(true)
  }

  function recharger() {
    setLoading(true)
    setVersion(v => v + 1)
  }

  async function sauvegarderModifications() {
  const { data: { user } } = await supabase.auth.getUser()
  // L'ordre suit la liste affichée dans l'éditeur.
  const etapesOrdonnees = etapes.map((e, i) => ({ ...e, ordre: i }))

  if (type === 'base') {
  // Vérifier si une copie existe déjà
  let requeteExistant = supabase
    .from('labo_protocoles_user')
    .select('*')
    .eq('protocole_base_id', protocoleId)
  requeteExistant = pourClinique
    ? requeteExistant.eq('equipe_id', teamId)
    : requeteExistant.eq('user_id', user.id).is('equipe_id', null)
  const { data: existant } = await requeteExistant.limit(1).maybeSingle()

  let protoUser = existant

  if (!existant) {
    const { data: nouveau } = await supabase
      .from('labo_protocoles_user')
      .insert({
        user_id: user.id,
        categorie_id: protocole.categorie_id,
        protocole_base_id: protocoleId,
        ...(pourClinique && { equipe_id: teamId }),
        titre: protocole.titre,
        description: materiel.filter(m => m.trim()).join('\n'),
      })
      .select()
      .single()
    protoUser = nouveau
  } else {
    await supabase
      .from('labo_protocoles_user')
      .update({
        titre: protocole.titre,
        description: materiel.filter(m => m.trim()).join('\n'),
      })
      .eq('id', existant.id)
  }

    if (protoUser) {
  if (existant) {
    // Supprimer les anciennes étapes et réinsérer
    await supabase.from('labo_etapes_user_custom').delete().eq('protocole_user_id', protoUser.id)
  }
  for (const etape of etapesOrdonnees) {
    await supabase.from('labo_etapes_user_custom').insert({
      protocole_user_id: protoUser.id,
      ordre: etape.ordre,
      titre: etape.titre,
      description: etape.description,
      minuteur: etape.minuteur ?? null,
      attention: etape.attention?.trim() || null,
      visible: etape.visible ?? true,
    })
  }
  setModeEdit(false)
  navigate(`/labo/protocole/${protoUser.id}?type=user`, { replace: true })
  return
}
  } else {
    await supabase.from('labo_protocoles_user').update({
      titre: protocole.titre,
      description: materiel.filter(m => m.trim()).join('\n')
    }).eq('id', protocoleId)

    for (const id of etapesRetirees) {
      await supabase.from('labo_etapes_user_custom').delete().eq('id', id)
    }
    setEtapesRetirees([])

    for (const etape of etapesOrdonnees) {
      if (etape.id?.toString().startsWith('new-')) {
        await supabase.from('labo_etapes_user_custom').insert({
          protocole_user_id: protocoleId,
          ordre: etape.ordre,
          titre: etape.titre,
          description: etape.description,
          minuteur: etape.minuteur ?? null,
          attention: etape.attention?.trim() || null,
          visible: etape.visible ?? true,
        })
      } else {
        await supabase.from('labo_etapes_user_custom').update({
          ordre: etape.ordre,
          titre: etape.titre,
          description: etape.description,
          minuteur: etape.minuteur ?? null,
          attention: etape.attention?.trim() || null,
          visible: etape.visible ?? true,
        }).eq('id', etape.id)
      }
    }
  }

  setModeEdit(false)
  recharger()
}

async function supprimerProtocole() {
  await supabase.from('labo_etapes_user_custom').delete().eq('protocole_user_id', protocoleId)
  await supabase.from('labo_protocoles_user').delete().eq('id', protocoleId)
  navigate(-1)
}
  if (loading) return <div className="admin-loading">{t('Chargement...')}</div>
  if (!protocole) return <div className="admin-vide">{t('Protocole introuvable')}</div>

  const etapesVisibles = modeEdit ? etapes : etapes.filter(e => e.visible !== false)
  const materielAffiche = materiel.filter(m => m.trim())

  const section = SECTIONS_LABO[protocole.categorie_id] || SECTION_LABO_DEFAUT
  const materielCoche = new Set(coches.materiel || [])
  const etapesFaites = new Set(coches.etapes || [])
  const nbFaites = etapesVisibles.filter(e => etapesFaites.has(String(e.id))).length
  const aDesCoches = materielCoche.size > 0 || nbFaites > 0
  // Un protocole de la clinique ne se modifie que par le propriétaire et les admins.
  const peutModifier = !(type === 'user' && protocole.equipe_id && roleEquipe !== 'admin' && roleEquipe !== 'proprietaire')
  const actionModifier = peutModifier && (
    <button type="button" className="gabarit-action" onClick={() => (type === 'base' && !estPro ? setShowProMsg(true) : passerEnEdition())}>
      <i className="ti ti-adjustments-horizontal" aria-hidden="true"></i>
      {type === 'base' ? t('Personnaliser') : t('Modifier')}
      {type === 'base' && <BadgePro enLigne />}
    </button>
  )

  return (
    <div className={`labo-detail-page protocole-page protocole-page--${section.domaine}`}>

      {/* ─── PERSONNALISER, sans liste de matériel pour l'accueillir ─── */}
      {!modeEdit && materielAffiche.length === 0 && actionModifier && (
        <div className="protocole-actions-vue">{actionModifier}</div>
      )}

      {/* ─── PERSONNALISER / MODIFIER (plein écran) ─── */}
      {modeEdit && (
        <EditeurProtocole
          titre={type === 'base' ? t('Personnaliser le protocole') : t('Modifier le protocole')}
          sousTitre={type === 'base' ? (pourClinique ? t('Copie modifiable pour ta clinique') : t('Copie modifiable pour toi'))
            : protocole.equipe_id ? t('Visible par toute la clinique') : t('Visible seulement par toi')}
          protocole={protocole}
          setProtocole={setProtocole}
          materiel={materiel}
          setMateriel={setMateriel}
          etapes={etapes}
          setEtapes={setEtapes}
          onAnnuler={() => { setModeEdit(false); recharger() }}
          onEnregistrer={sauvegarderModifications}
          onRetirerEtape={etape => {
            // Étape déjà enregistrée : supprimée de la base seulement à l'enregistrement.
            if (type === 'user' && !String(etape.id).startsWith('new-')) setEtapesRetirees(prev => [...prev, etape.id])
          }}
          onSupprimerProtocole={type === 'user' ? () => setShowConfirmSupprimer(true) : null}
        />
      )}

      {/* ─── MATÉRIEL À COCHER (vue) ───────── */}
      {!modeEdit && materielAffiche.length > 0 && (
        <GroupeGabarit titre={`${t('Matériel')} · ${materielAffiche.length}`} action={actionModifier}>
          <div className="protocole-materiel">
            {(toutVoir ? materielAffiche : materielAffiche.slice(0, 4)).map((item, i) => {
              const coche = materielCoche.has(item)
              return (
                <label key={i} className={`protocole-materiel-item${coche ? ' coche' : ''}`}>
                  <input type="checkbox" checked={coche} onChange={() => basculer('materiel', item)} />
                  <span>{item}</span>
                </label>
              )
            })}
            {materielAffiche.length > 4 && (
              <button type="button" className="protocole-voir-plus" onClick={() => setToutVoir(v => !v)}>
                <i className={`ti ${toutVoir ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true"></i>
                {toutVoir ? t('Voir moins') : tn(materielAffiche.length - 4, "Voir l'autre", 'Voir les {n} autres')}
              </button>
            )}
          </div>
        </GroupeGabarit>
      )}

      {/* ─── ÉTAPES ─────────────────────────── */}
      {!modeEdit && (
        <>
          <GroupeGabarit
            titre={t('Étapes')}
            action={(etapesVisibles.length > 0 || aDesCoches) && (
              <span className="protocole-progression">
                {etapesVisibles.length > 0 && t('{faites} sur {total} faites', { faites: nbFaites, total: etapesVisibles.length })}
                {/* Décoche le matériel et les étapes, pour un nouvel échantillon. */}
                {aDesCoches && (
                  <button type="button" className="protocole-decocher" onClick={() => enregistrerCoches({})}>
                    <i className="ti ti-rotate" aria-hidden="true"></i>
                    {t('Tout décocher')}
                  </button>
                )}
              </span>
            )}
          >
            <ol className="protocole-etapes">
              {etapesVisibles.map((etape, index) => {
                const faite = etapesFaites.has(String(etape.id))
                const { texte, attentions } = contenuEtape(etape)
                const duree = minuteurEtape(etape)
                return (
                  <li key={etape.id} className={`protocole-etape${faite ? ' faite' : ''}`}>
                    <button
                      type="button"
                      className="protocole-etape-num"
                      onClick={() => basculer('etapes', String(etape.id))}
                      aria-pressed={faite}
                      aria-label={t('Étape {n} faite', { n: index + 1 })}
                    >
                      {faite ? <i className="ti ti-check" aria-hidden="true"></i> : index + 1}
                    </button>
                    <div className="protocole-etape-corps">
                      <button type="button" className="protocole-etape-titre" onClick={() => basculer('etapes', String(etape.id))}>
                        {etape.titre}
                      </button>
                      {!faite && texte && <p className="protocole-etape-texte">{texte}</p>}
                      {!faite && attentions.map(a => (
                        <div key={a} className="protocole-attention">
                          <i className="ti ti-alert-triangle" aria-hidden="true"></i>
                          <span>{a}</span>
                        </div>
                      ))}
                      {!faite && duree && <Minuteur minutes={duree} />}
                    </div>
                  </li>
                )
              })}
            </ol>
          </GroupeGabarit>

          {section.references.length > 0 && (
            <GroupeGabarit titre={t('Références')}>
              {section.references.map(r => (
                <LigneReference key={r.id} titre={r.label} icone={r.icone} svg={r.svg} pro={r.pro} onClick={() => navigate(r.route)} />
              ))}
            </GroupeGabarit>
          )}
        </>
      )}

      {type === 'base' && !modeEdit && (
        <SignalerErreur categorie="Protocole labo" page={protocole.titre} icone="ti-flask" />
      )}

{showProMsg && <PopupPro onClose={() => setShowProMsg(false)} />}
      {showConfirmSupprimer && (
  <div className="popup-overlay" onClick={() => setShowConfirmSupprimer(false)}>
    <div className="popup-card" onClick={e => e.stopPropagation()}>
      <div className="popup-header">
        <span>{t('Supprimer le protocole')}</span>
        <button className="popup-close" onClick={() => setShowConfirmSupprimer(false)}>✕</button>
      </div>
      <div style={{ textAlign: 'center', padding: '8px 0 16px' }}>
        <i className="ti ti-trash" style={{ fontSize: 40, color: 'var(--accent-red)', marginBottom: 12, display: 'block' }}></i>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {enAnglais
            ? <>Delete <strong>{protocole.titre}</strong>? This action cannot be undone.</>
            : <>Supprimer <strong>{protocole.titre}</strong> ? Cette action est irréversible.</>}
        </p>
      </div>
      <div className="popup-actions-centrees">
        <button className="labo-btn-secondary" style={{ flex: 1 }} onClick={() => setShowConfirmSupprimer(false)}>
          {t('Annuler')}
        </button>
        <button className="btn-supprimer-medicament" style={{ flex: 1 }} onClick={supprimerProtocole}>
          {t('Supprimer')}
        </button>
      </div>
    </div>
  </div>
)}
    </div>
  )
}
