import { supabase } from './supabase'
import { t } from './i18n'

/* Protocoles du Calcul rapide (table protocoles_calcul).
   Un protocole garde les médicaments et leurs doses, jamais le poids :
   chaque patient repart de son propre poids.
   - Personnel : equipe_id vide, visible par son auteur seulement.
   - Clinique : equipe_id rempli, visible par toute l'équipe ; seuls les
     administrateurs et le propriétaire le créent ou le modifient. */

export const CATEGORIES_PROTOCOLE = [
  { id: 'premedication', label: t('Prémédication') },
  { id: 'induction', label: t('Induction') },
  { id: 'sedation', label: t('Sédation') },
  { id: 'analgesie', label: t('Analgésie') },
  { id: 'urgence', label: t('Urgence') },
  { id: 'autre', label: t('Autre') },
]

/* Exemple d'Adjuvet, offert à tous (même sans forfait) : un mélange de
   prémédication courant pour un chien en santé. En lecture seule ; on
   peut en enregistrer une copie à modifier. À l'ouverture, la plage, les
   voies et la concentration sont reprises de la fiche du médicament
   (même nom) ; les valeurs ci-dessous servent si la fiche est absente. */
export const PROTOCOLES_EXEMPLES = [
  {
    id: 'exemple-premed-chien-sante',
    exemple: true,
    melange: true,
    nom: t('Prémédication chien en santé'),
    categorie: 'premedication',
    espece: 'chien',
    note: t('Exemple Adjuvet pour un chien en santé (ASA I à II). Les deux se mélangent dans la même seringue, IM, 15 à 20 minutes avant l\'induction. Ajuste selon ton patient et le protocole de ta clinique.'),
    medicaments: [
      {
        nom: 'Dexmédétomidine', poso: '5', unite_dose: 'mcg/kg', unite_fiche: 'mcg/kg',
        dose_min: 2, dose_max: 10, concentration: '0.5', unite_concentration: 'mg/mL', voie: 'IM', voies: ['IM', 'IV'], seringue: 1,
      },
      {
        nom: 'Hydromorphone', poso: '0.1', unite_dose: 'mg/kg', unite_fiche: 'mg/kg',
        dose_min: 0.05, dose_max: 0.2, concentration: '2', unite_concentration: 'mg/mL', voie: 'IM', voies: ['IM', 'IV', 'SC'], seringue: 1,
      },
    ],
  },
]

// Champs d'un médicament gardés dans le protocole (une copie : le protocole
// reste utilisable même si la fiche change ou disparaît).
const CHAMPS_MEDICAMENT = [
  'medicament_id', 'custom_id', 'nom', 'poso', 'unite_dose', 'unite_fiche',
  'dose_min', 'dose_max', 'concentration', 'unite_concentration', 'voie', 'voies',
  // Numéro de la seringue partagée (1, 2, 3) quand le protocole a des mélanges ; absent : à part.
  'seringue',
]

export function versProtocole(items) {
  return items.map(item => {
    const copie = {}
    for (const c of CHAMPS_MEDICAMENT) if (item[c] !== undefined && item[c] !== null && item[c] !== '' && item[c] !== false) copie[c] = item[c]
    return copie
  })
}

/* Protocoles visibles : les siens (personnels) et, en forfait Équipe,
   ceux de la clinique. Triés par nom. */
export async function chargerProtocolesCalcul({ estEquipe, teamId }) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  const clinique = !!(estEquipe && teamId)
  const [perso, equipe] = await Promise.all([
    supabase.from('protocoles_calcul').select('*').eq('user_id', user.id).is('equipe_id', null),
    clinique
      ? supabase.from('protocoles_calcul').select('*').eq('equipe_id', teamId)
      : Promise.resolve({ data: [] }),
  ])
  if (perso.error) throw perso.error
  if (equipe.error) throw equipe.error
  return [
    ...(equipe.data || []).map(p => ({ ...p, clinique: true })),
    ...(perso.data || []).map(p => ({ ...p, clinique: false })),
  ].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}

/* Nouveau protocole, ou mise à jour si `id` est donné. Retourne la ligne. */
export async function enregistrerProtocoleCalcul({ id, nom, categorie, espece, melange, items, clinique, teamId }) {
  // Sans `items` (renommer), les médicaments et le mélange enregistrés restent tels quels.
  const champs = { nom: nom.trim(), categorie, espece }
  if (melange !== undefined) champs.melange = !!melange
  if (items) champs.medicaments = versProtocole(items)
  const requete = id
    ? supabase.from('protocoles_calcul').update(champs).eq('id', id)
    : supabase.from('protocoles_calcul').insert({ ...champs, equipe_id: clinique && teamId ? teamId : null })
  const { data, error } = await requete.select().single()
  if (error) throw error
  return { ...data, clinique: !!data.equipe_id }
}

export async function supprimerProtocoleCalcul(id) {
  const { error } = await supabase.from('protocoles_calcul').delete().eq('id', id)
  if (error) throw error
}
