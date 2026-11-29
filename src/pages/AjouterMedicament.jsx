import { useState, useEffect, useContext } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { traduireErreur } from '../lib/messagesErreur'
import { TitreContext } from '../context/NavigationContext'
import { useProfil } from '../context/ProfilContext'
import { ESPECES_EXOTIQUES, estExotiqueSeulement } from '../lib/especesExotiques'
import { t, tn, chiffres } from '../lib/i18n'
import { ESPECES_CONFIG } from '../data/especes'
import TiroirEspeces, { TiroirListe } from '../components/TiroirEspeces'

// Espèces proposées dans le tiroir de choix.
const ESPECES_FORMULAIRE = ['chien', 'chat', 'cheval', 'vache', 'mouton', 'lama', 'chevre', 'cochon', 'lapin', 'furet', 'oiseau', 'serpent', 'lezard', 'tortue', 'poisson', 'amphibien', 'rongeur', 'chinchilla', 'cobaye', 'herisson']
  .map(id => ({ id, ...ESPECES_CONFIG[id] }))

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

// Catégories groupées pour le tiroir de choix.
const GROUPES_CATEGORIES = [
  { titre: 'Usage courant',              categories: CATEGORIES.slice(0, CATEGORIES.indexOf('Antiparasitaires')) },
  { titre: 'Surtout chez les exotiques', categories: CATEGORIES.slice(CATEGORIES.indexOf('Antiparasitaires')) },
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

// Voies montrées d'emblée ; les autres s'ouvrent avec « + n autres voies ».
const VOIES_PRINCIPALES = ['Intraveineux (IV)', 'Intramusculaire (IM)', 'Sous-cutanée (SC)', 'Per Os (PO)']
// « Intraveineux (IV) » → « IV » ; une voie sans abréviation garde son nom.
const abreviationVoie = voie => voie.match(/\(([^)]+)\)$/)?.[1] ?? null

// Espèces offertes en puces ; les autres passent par le tiroir.
const ESPECES_RAPIDES = ['chien', 'chat', 'lapin']

// Informations cliniques : une ligne d'accordéon chacune.
const INFOS = [
  { champ: 'indication',         label: 'Indication',                        placeholder: 'Indication clinique' },
  { champ: 'interactions',       label: 'Interactions médicamenteuses',      placeholder: 'Interactions...' },
  { champ: 'effets_secondaires', label: 'Effets secondaires',                placeholder: 'Effets secondaires...' },
  { champ: 'contre_indications', label: 'Contre-indications et précautions', placeholder: 'Contre-indications...' },
  { champ: 'notes',              label: 'Notes',                             placeholder: 'Notes...' },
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
  const [tiroirCategorie, setTiroirCategorie] = useState(false)
  const [voiesOuvertes, setVoiesOuvertes] = useState(false)
  const [infoOuverte, setInfoOuverte] = useState(null)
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

  function toggleSousCategorie(nom) {
    setForm(prev => {
      const actuelles = prev.sous_categories || []
      return {
        ...prev,
        sous_categories: actuelles.includes(nom) ? actuelles.filter(s => s !== nom) : [...actuelles, nom],
      }
    })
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

  const especesVisibles = [...ESPECES_RAPIDES, ...form.especes.filter(e => !ESPECES_RAPIDES.includes(e))]
  const autresVoies = VOIES.filter(v => !VOIES_PRINCIPALES.includes(v))
  const voiesVisibles = voiesOuvertes
    ? VOIES_PRINCIPALES
    : [...VOIES_PRINCIPALES, ...autresVoies.filter(v => form.voies_admin.includes(v))]

  function puceVoie(voie) {
    const choisie = form.voies_admin.includes(voie)
    const abrege = abreviationVoie(voie)
    return (
      <button
        key={voie}
        type="button"
        className={`medf-puce${choisie ? ' actif' : ''}`}
        aria-pressed={choisie}
        aria-label={abrege ? t(voie) : undefined}
        title={abrege ? t(voie) : undefined}
        onClick={() => toggleVoie(voie)}
      >
        {abrege || t(voie)}
      </button>
    )
  }

  function champUnite({ id, label, requis, valeur, champ, unites, champUnite, uniteFixe }) {
    return (
      <div className="medf-champ">
        <label htmlFor={id} className="medf-etiquette">
          {label}{requis && <span className="medf-requis"> *</span>}
        </label>
        <div className="medf-saisie medf-saisie--unite">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={valeur}
            onChange={e => handleChange(champ, e.target.value.replace(',', '.'))}
          />
          {uniteFixe
            ? <span className="medf-unite-fixe">{chiffres(uniteFixe)}</span>
            : (
              <span className="medf-unite">
                <select value={form[champUnite]} onChange={e => handleChange(champUnite, e.target.value)} aria-label={t('Unité')}>
                  {unites.map(u => <option key={u} value={u}>{chiffres(u)}</option>)}
                </select>
                <i className="ti ti-chevron-down" aria-hidden="true"></i>
              </span>
            )}
        </div>
      </div>
    )
  }

  const champConcentration = champUnite({
    id: 'medf-concentration', label: t('Concentration'), requis: true, valeur: form.concentration,
    champ: 'concentration', unites: UNITES_CONC, champUnite: 'unite_concentration',
  })

  return (
    <div className="medf-page">

      {/* ─── IDENTIFICATION ─── */}
      <section className="medf-section">
        <div className="medf-section-entete">
          <h2>{t('Identification')}</h2>
          <span className="medf-section-note"><span className="medf-requis">*</span> {t('obligatoire')}</span>
        </div>

        <div className="medf-champ">
          <label htmlFor="medf-nom" className="medf-etiquette">{t('Nom')}<span className="medf-requis"> *</span></label>
          <div className="medf-saisie">
            <input id="medf-nom" placeholder={t('Nom du médicament')} value={form.nom} onChange={e => handleChange('nom', e.target.value)} />
          </div>
        </div>

        <div className="medf-champ">
          <span id="medf-categorie-etiquette" className="medf-etiquette">{t('Catégorie')}<span className="medf-requis"> *</span></span>
          <button
            type="button"
            className="medf-saisie medf-saisie--liste medf-choix"
            aria-labelledby="medf-categorie-etiquette"
            aria-haspopup="dialog"
            onClick={() => setTiroirCategorie(true)}
          >
            <span className={form.categorie ? '' : 'medf-choix-vide'}>
              {form.categorie ? t(form.categorie) : t('Choisir une catégorie')}
            </span>
            <i className="ti ti-chevron-down" aria-hidden="true"></i>
          </button>
        </div>

        {sousCategoriesDisponibles.length > 0 && (
          <div className="medf-champ">
            <span className="medf-etiquette">{t('Sous-catégorie(s)')}</span>
            <div className="medf-puces">
              {sousCategoriesDisponibles.map(sc => {
                const choisie = (form.sous_categories || []).includes(sc.nom)
                return (
                  <button key={sc.id} type="button" className={`medf-puce${choisie ? ' actif' : ''}`} aria-pressed={choisie} onClick={() => toggleSousCategorie(sc.nom)}>
                    {t(sc.nom)}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="medf-champ">
          <span className="medf-etiquette">{t('Espèces')}<span className="medf-requis"> *</span></span>
          <div className="medf-puces">
            {especesVisibles.map(id => {
              const esp = ESPECES_CONFIG[id]
              const choisie = form.especes.includes(id)
              return (
                <button key={id} type="button" className={`medf-puce medf-puce--espece${choisie ? ' actif' : ''}`} aria-pressed={choisie} onClick={() => toggleEspece(id)}>
                  {esp?.icone && <img src={esp.icone} alt="" />}
                  {esp?.label || id}
                </button>
              )
            })}
            <button type="button" className="medf-puce medf-puce--autres" onClick={() => setPopupEspece(true)}>
              <i className="ti ti-dots" aria-hidden="true"></i>
              {t('Autres')}
            </button>
          </div>
        </div>
      </section>

      {/* ─── DOSAGE ─── */}
      <section className="medf-section">
        <div className="medf-section-entete"><h2>{t('Dosage')}</h2></div>
        <div className="medf-segments" role="radiogroup" aria-label={t('Dosage')}>
          {[['fixe', t('Dose fixe')], ['min_max', t('Dose min/max')]].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={form.type_dose === id} className={form.type_dose === id ? 'actif' : ''} onClick={() => handleChange('type_dose', id)}>
              {label}
            </button>
          ))}
        </div>
        {form.type_dose === 'fixe' ? (
          <div className="medf-grille">
            {champUnite({ id: 'medf-dose', label: t('Dose'), requis: true, valeur: form.dose_min, champ: 'dose_min', unites: UNITES_DOSE, champUnite: 'unite_dose' })}
            {champConcentration}
          </div>
        ) : (
          <div className="medf-grille">
            {champUnite({ id: 'medf-dose-min', label: t('Dose min'), requis: true, valeur: form.dose_min, champ: 'dose_min', unites: UNITES_DOSE, champUnite: 'unite_dose' })}
            {champUnite({ id: 'medf-dose-max', label: t('Dose max'), valeur: form.dose_max, champ: 'dose_max', uniteFixe: form.unite_dose })}
            {champConcentration}
          </div>
        )}
      </section>

      {/* ─── VOIES ─── */}
      <section className="medf-section">
        <div className="medf-section-entete">
          <h2>{t('Voies d\'administration')}</h2>
          {form.voies_admin.length > 0 && (
            <span className="medf-section-note">{tn(form.voies_admin.length, '{n} choisie', '{n} choisies')}</span>
          )}
        </div>
        <div className="medf-puces">
          {voiesVisibles.map(puceVoie)}
          {!voiesOuvertes && (
            <button type="button" className="medf-lien" onClick={() => setVoiesOuvertes(true)}>
              <i className="ti ti-plus" aria-hidden="true"></i>
              {tn(autresVoies.length, '{n} autre voie', '{n} autres voies')}
            </button>
          )}
        </div>
        {voiesOuvertes && (
          <>
            <div className="medf-puces medf-puces--autres">
              {autresVoies.map(puceVoie)}
            </div>
            <button type="button" className="medf-lien" onClick={() => setVoiesOuvertes(false)}>
              <i className="ti ti-chevron-up" aria-hidden="true"></i>
              {t('Moins de voies')}
            </button>
          </>
        )}
      </section>

      {/* ─── INFORMATIONS CLINIQUES ─── */}
      <section className="medf-section">
        <div className="medf-section-entete">
          <h2>{t('Informations cliniques')}</h2>
          <span className="medf-section-note">{t('Facultatif')}</span>
        </div>
        <div className="medf-infos">
          {INFOS.map(info => {
            const ouvert = infoOuverte === info.champ
            const texte = form[info.champ].trim()
            return (
              <div key={info.champ} className={`medf-info${ouvert ? ' ouvert' : ''}`}>
                <button
                  type="button"
                  className="medf-info-entete"
                  aria-expanded={ouvert}
                  aria-controls={`medf-${info.champ}`}
                  onClick={() => setInfoOuverte(ouvert ? null : info.champ)}
                >
                  <span className="medf-info-titre">
                    {t(info.label)}
                    {texte && !ouvert && <span className="medf-info-apercu">{texte}</span>}
                  </span>
                  {ouvert || texte
                    ? <i className={`ti ti-chevron-${ouvert ? 'up' : 'down'}`} aria-hidden="true"></i>
                    : <span className="medf-info-ajouter"><i className="ti ti-plus" aria-hidden="true"></i>{t('Ajouter')}</span>}
                </button>
                {ouvert && (
                  <textarea
                    id={`medf-${info.champ}`}
                    className="medf-info-texte"
                    aria-label={t(info.label)}
                    placeholder={t(info.placeholder)}
                    value={form[info.champ]}
                    onChange={e => handleChange(info.champ, e.target.value)}
                    rows={3}
                    autoFocus
                  />
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* ─── ENREGISTRER ─── */}
      <div className="medf-barre">
        {erreur && <div className="form-erreur" role="alert">{erreur}</div>}
        <button type="button" className="medf-enregistrer" onClick={sauvegarder} disabled={sauvegarde}>
          {sauvegarde ? t('Sauvegarde...') : t('Ajouter le médicament')}
        </button>
      </div>

      {tiroirCategorie && (
        <TiroirListe
          titre={t('Choisir une catégorie')}
          groupes={GROUPES_CATEGORIES.map(g => ({
            titre: t(g.titre),
            items: g.categories.map(c => ({ id: c, label: t(c) })),
          }))}
          estChoisi={c => form.categorie === c}
          onChange={c => handleChange('categorie', c)}
          onFermer={() => setTiroirCategorie(false)}
        />
      )}

      {popupEspece && (
        <TiroirEspeces
          multiple
          titre={t('Choisir une ou plusieurs espèce(s)')}
          options={ESPECES_FORMULAIRE}
          valeur={form.especes}
          onChange={toggleEspece}
          onFermer={() => setPopupEspece(false)}
        />
      )}

    </div>
  )
}
