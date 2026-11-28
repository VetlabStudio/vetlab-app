import { useState, useEffect, useContext } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { traduireErreur } from '../lib/messagesErreur'
import { TitreContext } from '../context/NavigationContext'
import { estExotiqueSeulement } from '../lib/especesExotiques'
import { t, chiffres } from '../lib/i18n'
import { ESPECES_CONFIG } from '../data/especes'

const VOIES = [
  'Intraveineux (IV)',
  'Intramusculaire (IM)',
  'Per Os (PO)',
  'Sous-cutanée (SC)',
  'Intranasal (IN)',
  'Épidural',
  'Topique',
  // Voies surtout utilisées chez les exotiques
  'Intraosseux (IO)',
  'Intrapéritonéal (IP)',
  'Intracœlomique',
  'Intratrachéal',
  'Nébulisation',
  'Bain',
  'Eau de boisson',
  'Nourriture',
  'Ophtalmique',
  'Auriculaire',
  'Intralésionnel',
  'Infiltration locale',
]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const UNITES_DOSE = ['mg/kg', 'mcg/kg', 'g/kg', 'UI/kg', 'mL/kg']
const UNITES_CONC = ['mg/mL', 'mcg/mL', 'UI/mL', '%']

export default function MedicamentCustomForm() {
  const navigate = useNavigate()
  const { id } = useParams() // medicament_id
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sauvegarde, setSauvegarde] = useState(false)
  const [erreur, setErreur] = useState('')
  const [popupEspece, setPopupEspece] = useState(false)
  const [customId, setCustomId] = useState(null)
  const [showConfirmSupprimer, setShowConfirmSupprimer] = useState(false)
  const { setTitreCustom } = useContext(TitreContext)
  /* Même contrat que la fiche : pendant une transition, les
     paramètres de route de la page sortante disparaissent. */
  const idValide = UUID.test(id || '')

  useEffect(() => {
    if (!idValide) return
    async function chargerDonnees() {
      const { data: { user } } = await supabase.auth.getUser()

      // Vérifier si un custom existe déjà
      // Chercher par medicament_id (copie d'un médicament de base)
      const { data: customParMedId } = await supabase
        .from('medicaments_custom')
        .select('*')
        .eq('user_id', user.id)
        .eq('medicament_id', id)
        .maybeSingle()

      // Chercher par id direct (médicament créé de zéro)
      // Sans filtre sur l'auteur : un admin modifie aussi un médicament de la
      // clinique créé par un autre admin (les règles d'accès décident).
      const { data: customDirect } = await supabase
        .from('medicaments_custom')
        .select('*')
        .eq('id', id)
        .maybeSingle()
      const custom = customParMedId || customDirect

      if (custom) {
        setCustomId(custom.id)
        setTitreCustom(t('Personnaliser · {nom}', { nom: custom.nom }))
        setForm({
          ...custom,
          type_dose: custom.dose_max ? 'min_max' : 'fixe',
          unite_dose: custom.unite_dose || 'mg/kg',
          unite_concentration: custom.unite_concentration || 'mg/mL',
          especes: custom.especes || [],
          voies_admin: custom.voies_admin || [],
          sous_categories: custom.sous_categories || [],
        })
      } else {
        // Copier depuis medicaments de base
        const { data: base } = await supabase
          .from('medicaments')
          .select('*')
          .eq('id', id)
          .single()

        if (base) {
          setTitreCustom(t('Personnaliser · {nom}', { nom: base.nom }))
          setForm({
            ...base,
            type_dose: base.dose_max ? 'min_max' : 'fixe',
            // Fiche exotique en posologie seule : unités par défaut si on ajoute une dose.
            unite_dose: base.unite_dose || 'mg/kg',
            unite_concentration: base.unite_concentration || 'mg/mL',
            especes: base.especes || [],
            voies_admin: base.voies_admin || [],
            sous_categories: base.sous_categories || [],
          })
        }
      }

      setLoading(false)
    }
    chargerDonnees()
  }, [id, idValide, setTitreCustom])

  function handleChange(champ, valeur) {
    setForm(prev => ({ ...prev, [champ]: valeur }))
  }

  function toggleVoie(voie) {
    setForm(prev => ({
      ...prev,
      voies_admin: prev.voies_admin.includes(voie)
        ? prev.voies_admin.filter(v => v !== voie)
        : [...prev.voies_admin, voie],
    }))
  }

  function toggleEspece(espece) {
    setForm(prev => ({
      ...prev,
      especes: prev.especes.includes(espece)
        ? prev.especes.filter(e => e !== espece)
        : [...prev.especes, espece],
    }))
  }

  async function sauvegarder() {
    setErreur('')
    if (!form.nom?.trim()) return setErreur(t('Le nom est requis.'))
    // Exotiques : une posologie sans dose par kg (bain, gouttes, par animal) est permise.
    const posologieSeule = estExotiqueSeulement(form.especes) && !form.dose_min
    if (!form.dose_min && !posologieSeule) return setErreur(t('La dose est requise.'))
    if (!form.concentration && !posologieSeule) return setErreur(t('La concentration est requise.'))

    setSauvegarde(true)
    const { data: { user } } = await supabase.auth.getUser()

    const payload = {
  user_id:             user.id,
  medicament_id: form.medicament_id || (customId ? null : id),
      nom:                 form.nom.trim(),
      categorie:           form.categorie,
      indication:          form.indication,
      dose_min:            form.dose_min ? parseFloat(form.dose_min) : null,
      dose_max:            form.type_dose === 'min_max' && form.dose_max ? parseFloat(form.dose_max) : null,
      unite_dose:          posologieSeule ? null : form.unite_dose,
      concentration:       form.concentration ? parseFloat(form.concentration) : null,
      unite_concentration: form.unite_concentration,
      voies_admin:         form.voies_admin,
      sous_categories:     form.sous_categories,
      interactions:        form.interactions,
      effets_secondaires:  form.effets_secondaires,
      contre_indications:  form.contre_indications,
      notes:               form.notes,
      especes:             form.especes,
      updated_at:          new Date().toISOString(),
    }
    if (customId) {
      const { error } = await supabase
        .from('medicaments_custom')
        .update(payload)
        .eq('id', customId)
      if (error) { setErreur(traduireErreur(error, "Le médicament n'a pas pu être enregistré.")); setSauvegarde(false); return }
    } else {
      const { error } = await supabase
        .from('medicaments_custom')
        .insert(payload)
      if (error) { setErreur(traduireErreur(error, "Le médicament n'a pas pu être enregistré.")); setSauvegarde(false); return }
    }

    setSauvegarde(false)
    navigate(-1)
  }

  async function reinitialiser() {
   await supabase
  .from('medicaments_custom')
  .delete()
  .eq('id', customId)

    // Un médicament créé de zéro peut n'avoir aucune catégorie.
    if (!form.categorie) { navigate('/drogues'); return }
    // Fiche exotique : sa liste est celle de l'espèce, pas une catégorie de Pharmacologie.
    if (estExotiqueSeulement(form.especes)) { navigate(-1); return }

    navigate(`/drogues/${form.categorie
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s*\/\s*/g, '-')
  .replace(/\s+/g, '-')
  .replace(/[^a-z0-9-]/g, '')}`)
  }

  if (idValide && loading) return <div className="admin-loading">{t('Chargement...')}</div>
  if (!form)   return <div className="admin-vide">{t('Médicament introuvable')}</div>

  return (
    <div className="admin-page">
      <div className="form-scroll">

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0 }}>
          <button className="btn-enregistrer-header" onClick={sauvegarder} disabled={sauvegarde}>
            {sauvegarde ? '...' : t('Enregistrer')}
          </button>
        </div>

        {/* NOM */}
        <div className="form-groupe">
          <label className="form-label">{t('Nom')}</label>
          <input
            className="form-input"
            value={form.nom}
            onChange={e => handleChange('nom', e.target.value)}
          />
        </div>

        {/* INDICATION */}
        <div className="form-groupe">
          <label className="form-label">{t('Indication')}</label>
          <input
            className="form-input"
            value={form.indication || ''}
            onChange={e => handleChange('indication', e.target.value)}
          />
        </div>

        {/* ESPÈCES */}
        <div className="form-groupe">
          <label className="form-label">{t('Espèce(s)')}</label>
          <div className="espece-choisir">
            <span className="espece-choisie-texte">
              {form.especes.length
                ? form.especes.map(e => ESPECES_CONFIG[e]?.label || e).join(', ')
                : t('Aucune espèce choisie')}
            </span>
            <button type="button" className="btn-choisir-espece" onClick={() => setPopupEspece(true)}>
              {t('Choisir')}
            </button>
          </div>
        </div>

        {/* TYPE DE DOSE */}
        <div className="form-groupe">
          <label className="form-label">{t('Dosage')}</label>
          <div className="toggle-groupe">
            <button type="button" className={`toggle-btn ${form.type_dose === 'fixe' ? 'actif' : ''}`} onClick={() => handleChange('type_dose', 'fixe')}>{t('Dose fixe')}</button>
            <button type="button" className={`toggle-btn ${form.type_dose === 'min_max' ? 'actif' : ''}`} onClick={() => handleChange('type_dose', 'min_max')}>{t('Dose min/max')}</button>
          </div>
          {form.type_dose === 'fixe' ? (
            <div className="input-avec-unite">
              <input className="form-input" type="text" inputMode="decimal" value={form.dose_min} onChange={e => handleChange('dose_min', e.target.value)} />
              <select className="form-select-unite" value={form.unite_dose} onChange={e => handleChange('unite_dose', e.target.value)}>
                {UNITES_DOSE.map(u => <option key={u} value={u}>{chiffres(u)}</option>)}
              </select>
            </div>
          ) : (
            <div className="input-min-max">
              <div className="input-avec-unite">
                <input className="form-input" placeholder={t('Min')} type="text" inputMode="decimal" value={form.dose_min} onChange={e => handleChange('dose_min', e.target.value)} />
                <select className="form-select-unite" value={form.unite_dose} onChange={e => handleChange('unite_dose', e.target.value)}>
                  {UNITES_DOSE.map(u => <option key={u} value={u}>{chiffres(u)}</option>)}
                </select>
              </div>
              <div className="input-avec-unite">
                <input className="form-input" placeholder={t('Max')} type="text" inputMode="decimal" value={form.dose_max || ''} onChange={e => handleChange('dose_max', e.target.value)} />
                <span className="unite-fixe">{chiffres(form.unite_dose)}</span>
              </div>
            </div>
          )}
        </div>

        {/* CONCENTRATION */}
        <div className="form-groupe">
          <label className="form-label">{t('Concentration')}</label>
          <div className="input-avec-unite">
            <input className="form-input" type="text" inputMode="decimal" value={form.concentration} onChange={e => handleChange('concentration', e.target.value)} />
            <select className="form-select-unite" value={form.unite_concentration} onChange={e => handleChange('unite_concentration', e.target.value)}>
              {UNITES_CONC.map(u => <option key={u} value={u}>{chiffres(u)}</option>)}
            </select>
          </div>
        </div>

        {/* VOIES */}
        <div className="form-groupe">
          <label className="form-label">{t('Voies d\'administration')}</label>
          <div className="voies-liste">
            {VOIES.map(voie => (
              <label key={voie} className="voie-item">
                <span>{t(voie)}</span>
                <input type="checkbox" checked={form.voies_admin.includes(voie)} onChange={() => toggleVoie(voie)} />
              </label>
            ))}
          </div>
        </div>

        {/* INTERACTIONS */}
        <div className="form-groupe">
          <label className="form-label">{t('Interactions médicamenteuses')}</label>
          <textarea className="form-textarea" value={form.interactions || ''} onChange={e => handleChange('interactions', e.target.value)} rows={4} />
        </div>

        {/* EFFETS SECONDAIRES */}
        <div className="form-groupe">
          <label className="form-label">{t('Effets secondaires')}</label>
          <textarea className="form-textarea" value={form.effets_secondaires || ''} onChange={e => handleChange('effets_secondaires', e.target.value)} rows={4} />
        </div>

        {/* CONTRE INDICATIONS */}
        <div className="form-groupe">
          <label className="form-label">{t('Contre-indications et précautions')}</label>
          <textarea className="form-textarea" value={form.contre_indications || ''} onChange={e => handleChange('contre_indications', e.target.value)} rows={4} />
        </div>

        {/* NOTES */}
        <div className="form-groupe">
          <label className="form-label">{t('Notes')}</label>
          <textarea className="form-textarea" value={form.notes || ''} onChange={e => handleChange('notes', e.target.value)} rows={4} />
        </div>

        {erreur && <div className="form-erreur">{erreur}</div>}

        <button className="btn-sauvegarder" onClick={sauvegarder} disabled={sauvegarde}>
          {sauvegarde ? t('Sauvegarde...') : t('Enregistrer')}
        </button>

        {customId && (
  <button className="btn-supprimer-medicament" onClick={() => setShowConfirmSupprimer(true)}>
    {form.medicament_id ? t('Réinitialiser aux valeurs de base') : t('Supprimer ce médicament')}
  </button>
)}

      </div>

      {/* POPUP ESPÈCES */}
      {popupEspece && (
        <div className="popup-overlay" onClick={() => setPopupEspece(false)}>
          <div className="popup-card" onClick={e => e.stopPropagation()}>
            <div className="popup-header">
              <span>{t('Choisir une ou plusieurs espèce(s)')}</span>
              <button className="popup-close" onClick={() => setPopupEspece(false)}>✕</button>
            </div>
            <div className="popup-especes">
              {[
{ id: 'chien',        label: 'Chien',              icone: '/icone-chien.svg' },
{ id: 'chat',         label: 'Chat',               icone: '/icone-chat.svg' },
{ id: 'cheval',       label: 'Cheval',             icone: '/icone-cheval.svg' },
{ id: 'vache',        label: 'Vache',              icone: '/icone-vache.svg' },
{ id: 'mouton',       label: 'Mouton',             icone: '/icone-mouton.svg' },
{ id: 'lama',         label: 'Lama',               icone: '/icone-lama.svg' },
{ id: 'chevre',       label: 'Chèvre',             icone: '/icone-chevre.svg' },
{ id: 'cochon',       label: 'Cochon',             icone: '/icone-cochon.svg' },
{ id: 'lapin',        label: 'Lapin',              icone: '/icone-lapin.svg' },
{ id: 'furet',        label: 'Furet',              icone: '/icone-furet.svg', ratio: 38 / 30 },
{ id: 'oiseau',       label: 'Oiseau',             icone: '/icone-oiseau.svg' },
{ id: 'serpent',      label: 'Serpent',            icone: '/icone-serpent.svg' },
{ id: 'lezard',       label: 'Lézard',             icone: '/icone-lezard.svg' },
{ id: 'tortue',       label: 'Tortue',             icone: '/icone-tortue.svg' },
{ id: 'poisson',      label: 'Poisson',            icone: '/icone-poisson.svg' },
{ id: 'amphibien',    label: 'Amphibien',          icone: '/icone-grenouille.svg' },
{ id: 'rongeur',      label: 'Rongeur',            icone: '/icone-rongeurs.svg' },
{ id: 'chinchilla',   label: 'Chinchilla',         icone: '/icone-chinchilla.svg' },
{ id: 'cobaye',       label: 'Cochon d\'Inde',     icone: '/icone-cobaye.svg' },
{ id: 'herisson',     label: 'Hérisson',           icone: '/icone-herisson.svg' },
].map(esp => (
  <label key={esp.id} className="popup-espece-item">
    <input type="checkbox" checked={form.especes.includes(esp.id)} onChange={() => toggleEspece(esp.id)} />
    {esp.icone
      ? <img src={esp.icone} alt={t(esp.label)} className="espece-icone-popup" style={esp.ratio ? { width: 28 * esp.ratio } : undefined} />
      : <div className="espece-icone-popup espece-icone-placeholder"></div>
    }
    <span>{t(esp.label)}</span>
  </label>
))}
            </div>
            <button className="btn-sauvegarder" onClick={() => setPopupEspece(false)}>{t('Confirmer')}</button>
          </div>
        </div>
      )}
      {showConfirmSupprimer && (
  <div className="popup-overlay" onClick={() => setShowConfirmSupprimer(false)}>
    <div className="popup-card" onClick={e => e.stopPropagation()}>
      <div className="popup-header">
        <span>{form.medicament_id ? t('Réinitialiser') : t('Supprimer le médicament')}</span>
        <button className="popup-close" onClick={() => setShowConfirmSupprimer(false)}>✕</button>
      </div>
      <div style={{ textAlign: 'center', padding: '8px 0 16px' }}>
        <i className="ti ti-trash" style={{ fontSize: 40, color: 'var(--accent-red)', marginBottom: 12, display: 'block' }}></i>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {form.medicament_id
            ? t('Réinitialiser aux valeurs de base ? Vos modifications seront perdues.')
            : t('Supprimer {nom} ? Cette action est irréversible.', { nom: form.nom })}
        </p>
      </div>
      <div className="popup-actions-centrees">
        <button className="labo-btn-secondary" style={{ flex: 1 }} onClick={() => setShowConfirmSupprimer(false)}>
          {t('Annuler')}
        </button>
        <button className="btn-supprimer-medicament" style={{ flex: 1 }} onClick={reinitialiser}>
          {form.medicament_id ? t('Réinitialiser') : t('Supprimer')}
        </button>
      </div>
    </div>
  </div>
)}
    </div>
  )
}
