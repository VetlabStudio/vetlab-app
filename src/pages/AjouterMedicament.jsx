import { useState, useEffect, useContext } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { traduireErreur } from '../lib/messagesErreur'
import { TitreContext } from '../context/NavigationContext'
import { useProfil } from '../context/ProfilContext'
import { ESPECES_EXOTIQUES, estExotiqueSeulement } from '../lib/especesExotiques'
import { t, chiffres } from '../lib/i18n'
import { ESPECES_CONFIG } from '../data/especes'

const CATEGORIES = [
  'Anesthésiques / Analgésiques',
  'Antibiotiques',
  'Antidiarrhéiques',
  'Antiémétiques',
  'Antihistaminiques',
  'Anti-inflammatoires',
  'Urgence',
  'Cardiovasculaires',
  'Gastroprotecteurs',
  'Neurologiques',
  'Respiratoires',
  'Antagonistes',
  // Catégories surtout utilisées chez les exotiques
  'Antiparasitaires',
  'Antifongiques',
  'Antiviraux',
  'Hormones',
  'Vitamines et minéraux',
  'Oncologie',
  'Ophtalmologie',
  'Antiseptiques et bains',
  'Divers',
]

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

const UNITES_DOSE = ['mg/kg', 'mcg/kg', 'UI/kg', 'mL/kg']
const UNITES_CONC = ['mg/mL', 'mcg/mL', 'UI/mL', '%']

const VIDE = {
  nom: '',
  categorie: '',
  especes: [],
  indication: '',
  type_dose: 'fixe',
  dose_min: '',
  dose_max: '',
  unite_dose: 'mg/kg',
  concentration: '',
  unite_concentration: 'mg/mL',
  voies_admin: [],
  interactions: '',
  effets_secondaires: '',
  contre_indications: '',
  notes: '',
}

export default function AjouterMedicament() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { setTitreCustom } = useContext(TitreContext)
  const { estEquipe, roleEquipe, teamId } = useProfil()
  const peutModifier = !estEquipe || roleEquipe === 'admin' || roleEquipe === 'proprietaire'

  useEffect(() => {
    if (!peutModifier) navigate(-1)
  }, [peutModifier, navigate])
  const categorieParam = searchParams.get('categorie')
  // Depuis la liste d'une espèce exotique, l'espèce est cochée d'avance.
  const especeParam = searchParams.get('espece')
  const [form, setForm] = useState(() => ({
    ...VIDE,
    ...(CATEGORIES.includes(categorieParam) ? { categorie: categorieParam } : {}),
    ...(ESPECES_EXOTIQUES.includes(especeParam) ? { especes: [especeParam] } : {}),
  }))
  const [sauvegarde, setSauvegarde] = useState(false)
  const [erreur, setErreur] = useState('')
  const [popupEspece, setPopupEspece] = useState(false)
  const [sousCategoriesDisponibles, setSousCategoriesDisponibles] = useState([])

  useEffect(() => {
    return () => setTitreCustom('')
  }, [setTitreCustom])
  useEffect(() => {
  async function chargerSousCategories() {
    if (!form.categorie) return
    const { data } = await supabase
      .from('sous_categories')
      .select('*')
      .eq('categorie', form.categorie)
      .order('ordre', { ascending: true })
    setSousCategoriesDisponibles(data || [])
  }
  chargerSousCategories()
}, [form.categorie])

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
    if (!form.nom.trim())     return setErreur(t('Le nom est requis.'))
    if (!form.categorie)      return setErreur(t('La catégorie est requise.'))
    if (!form.especes.length) return setErreur(t('Choisir au moins une espèce.'))
    // Exotiques : une posologie sans dose par kg (bain, gouttes, par animal) est permise.
    const posologieSeule = estExotiqueSeulement(form.especes) && !form.dose_min
    if (!form.dose_min && !posologieSeule) return setErreur(t('La dose est requise.'))
    if (!form.concentration && !posologieSeule) return setErreur(t('La concentration est requise.'))

    setSauvegarde(true)
    const { data: { user } } = await supabase.auth.getUser()

    const payload = {
      user_id:             user.id,
      nom:                 form.nom.trim(),
      categorie:           form.categorie,
      indication:          form.indication,
      dose_min:            form.dose_min ? parseFloat(form.dose_min) : null,
      dose_max:            form.type_dose === 'min_max' && form.dose_max ? parseFloat(form.dose_max) : null,
      unite_dose:          posologieSeule ? null : form.unite_dose,
      concentration:       form.concentration ? parseFloat(form.concentration) : null,
      unite_concentration: form.unite_concentration,
      voies_admin:         form.voies_admin,
      interactions:        form.interactions,
      effets_secondaires:  form.effets_secondaires,
      contre_indications:  form.contre_indications,
      notes:               form.notes,
      especes:             form.especes,
    }
    if (estEquipe && teamId) payload.equipe_id = teamId

    const { error } = await supabase.from('medicaments_custom').insert({
      ...payload,
      medicament_id: null,
    })

    if (error) {
      setErreur(traduireErreur(error, "Le médicament n'a pas pu être enregistré."))
      setSauvegarde(false)
      return
    }

    setSauvegarde(false)
    navigate(-1)
  }

  return (
    <div className="admin-page">
      <div className="form-scroll">

        {/* NOM */}
        <div className="form-groupe">
          <label className="form-label">{t('Nom *')}</label>
          <input
            className="form-input"
            placeholder={t('Nom du médicament')}
            value={form.nom}
            onChange={e => handleChange('nom', e.target.value)}
          />
        </div>

        {/* INDICATION */}
        <div className="form-groupe">
          <label className="form-label">{t('Indication')}</label>
          <input
            className="form-input"
            placeholder={t('Indication clinique')}
            value={form.indication}
            onChange={e => handleChange('indication', e.target.value)}
          />
        </div>

        {/* CATÉGORIE */}
        <div className="form-groupe">
          <label className="form-label">{t('Catégorie *')}</label>
          <select
            className="form-input form-select"
            value={form.categorie}
            onChange={e => handleChange('categorie', e.target.value)}
          >
            <option value="">{t('Choisir une catégorie')}</option>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{t(c)}</option>
            ))}
          </select>
        </div>

        {/* SOUS-CATÉGORIES */}
{sousCategoriesDisponibles.length > 0 && (
  <div className="form-groupe">
    <label className="form-label">{t('Sous-catégorie(s)')}</label>
    <div className="voies-liste">
      {sousCategoriesDisponibles.map(sc => (
        <label key={sc.id} className="voie-item">
          <span>{t(sc.nom)}</span>
          <input
            type="checkbox"
            checked={(form.sous_categories || []).includes(sc.nom)}
            onChange={() => {
              setForm(prev => {
                const current = prev.sous_categories || []
                return {
                  ...prev,
                  sous_categories: current.includes(sc.nom)
                    ? current.filter(s => s !== sc.nom)
                    : [...current, sc.nom],
                }
              })
            }}
          />
        </label>
      ))}
    </div>
  </div>
)}

        {/* ESPÈCES */}
        <div className="form-groupe">
          <label className="form-label">{t('Espèce(s) *')}</label>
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
          <label className="form-label">{t('Dosage *')}</label>
          <div className="toggle-groupe">
            <button type="button" className={`toggle-btn ${form.type_dose === 'fixe' ? 'actif' : ''}`} onClick={() => handleChange('type_dose', 'fixe')}>{t('Dose fixe')}</button>
            <button type="button" className={`toggle-btn ${form.type_dose === 'min_max' ? 'actif' : ''}`} onClick={() => handleChange('type_dose', 'min_max')}>{t('Dose min/max')}</button>
          </div>
          {form.type_dose === 'fixe' ? (
            <div className="input-avec-unite">
              <input className="form-input" type="text" inputMode="decimal" placeholder={t('Dose')} value={form.dose_min} onChange={e => handleChange('dose_min', e.target.value)} />
              <select className="form-select-unite" value={form.unite_dose} onChange={e => handleChange('unite_dose', e.target.value)}>
                {UNITES_DOSE.map(u => <option key={u} value={u}>{chiffres(u)}</option>)}
              </select>
            </div>
          ) : (
            <div className="input-min-max">
              <div className="input-avec-unite">
                <input className="form-input" placeholder={t('Dose min')} type="text" inputMode="decimal" value={form.dose_min} onChange={e => handleChange('dose_min', e.target.value)} />
                <select className="form-select-unite" value={form.unite_dose} onChange={e => handleChange('unite_dose', e.target.value)}>
                  {UNITES_DOSE.map(u => <option key={u} value={u}>{chiffres(u)}</option>)}
                </select>
              </div>
              <div className="input-avec-unite">
                <input className="form-input" placeholder={t('Dose max')} type="text" inputMode="decimal" value={form.dose_max} onChange={e => handleChange('dose_max', e.target.value)} />
                <span className="unite-fixe">{chiffres(form.unite_dose)}</span>
              </div>
            </div>
          )}
        </div>

        {/* CONCENTRATION */}
        <div className="form-groupe">
          <label className="form-label">{t('Concentration *')}</label>
          <div className="input-avec-unite">
            <input className="form-input" type="text" inputMode="decimal" placeholder={t('Concentration')} value={form.concentration} onChange={e => handleChange('concentration', e.target.value)} />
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
          <textarea className="form-textarea" placeholder={t('Interactions...')} value={form.interactions} onChange={e => handleChange('interactions', e.target.value)} rows={4} />
        </div>

        {/* EFFETS SECONDAIRES */}
        <div className="form-groupe">
          <label className="form-label">{t('Effets secondaires')}</label>
          <textarea className="form-textarea" placeholder={t('Effets secondaires...')} value={form.effets_secondaires} onChange={e => handleChange('effets_secondaires', e.target.value)} rows={4} />
        </div>

        {/* CONTRE INDICATIONS */}
        <div className="form-groupe">
          <label className="form-label">{t('Contre-indications et précautions')}</label>
          <textarea className="form-textarea" placeholder={t('Contre-indications...')} value={form.contre_indications} onChange={e => handleChange('contre_indications', e.target.value)} rows={4} />
        </div>

        {/* NOTES */}
        <div className="form-groupe">
          <label className="form-label">{t('Notes')}</label>
          <textarea className="form-textarea" placeholder={t('Notes...')} value={form.notes} onChange={e => handleChange('notes', e.target.value)} rows={4} />
        </div>

        {erreur && <div className="form-erreur">{erreur}</div>}

        <button className="btn-sauvegarder" onClick={sauvegarder} disabled={sauvegarde}>
          {sauvegarde ? t('Sauvegarde...') : t('Ajouter')}
        </button>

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
  { id: 'oiseau',       label: 'Oiseau',            icone: '/icone-oiseau.svg' },
  { id: 'serpent',      label: 'Serpent',            icone: '/icone-serpent.svg' },
  { id: 'lezard',       label: 'Lézard',             icone: '/icone-lezard.svg' },
  { id: 'tortue',       label: 'Tortue',             icone: '/icone-tortue.svg' },
  { id: 'poisson',      label: 'Poisson',           icone: '/icone-poisson.svg' },
  { id: 'amphibien',    label: 'Amphibien',         icone: '/icone-grenouille.svg' },
  { id: 'rongeur',      label: 'Rongeur',           icone: '/icone-rongeurs.svg' },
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

    </div>
  )
}
