import { supabase } from './supabase'

/* Résumé de la clinique pour le widget de l'accueil et les cartes de la
   page Équipe : messages nouveaux au babillard, tâches à faire.

   « Nouveau » = publié par un collègue depuis ta dernière visite du
   babillard. Cette visite est gardée dans ce téléphone (localStorage) :
   sur un autre appareil, le compte repart de la dernière semaine. */

const CLE_VISITE = teamId => `adjuvet_babillard_vu:${teamId}`
const UNE_SEMAINE = 7 * 86400000

export function derniereVisiteBabillard(teamId) {
  try {
    const v = localStorage.getItem(CLE_VISITE(teamId))
    if (v) return v
  } catch { /* stockage bloqué */ }
  return new Date(Date.now() - UNE_SEMAINE).toISOString()
}

export function noterVisiteBabillard(teamId) {
  try { localStorage.setItem(CLE_VISITE(teamId), new Date().toISOString()) } catch { /* stockage bloqué */ }
}

// Vrai si la date (ISO) est dans les 7 derniers jours.
export function cetteSemaine(iso) {
  return !!iso && new Date(iso).getTime() >= Date.now() - UNE_SEMAINE
}

// Échéance d'une tâche par rapport à aujourd'hui, en jours (négatif = en retard).
export function joursAvantEcheance(dateEcheance) {
  if (!dateEcheance) return null
  const auj = new Date()
  auj.setHours(0, 0, 0, 0)
  const d = new Date(dateEcheance.slice(0, 10) + 'T00:00:00')
  return Math.round((d - auj) / 86400000)
}

/* { nouveaux, aFaire, pourToi, enRetard } pour la clinique.
   aFaire : tâches pas terminées (à faire ou en cours). */
export async function chargerResumeEquipe(teamId) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!teamId || !user) return null
  const depuis = derniereVisiteBabillard(teamId)
  const [{ count: nouveaux }, { data: taches }] = await Promise.all([
    supabase.from('babillard_messages')
      .select('id', { count: 'exact', head: true })
      .eq('team_id', teamId)
      .eq('archived', false)
      .neq('user_id', user.id)
      .gt('created_at', depuis),
    supabase.from('taches')
      .select('statut, assignee_id, date_echeance')
      .eq('team_id', teamId)
      .neq('statut', 'termine'),
  ])
  const liste = taches || []
  return {
    nouveaux: nouveaux || 0,
    aFaire: liste.length,
    pourToi: liste.filter(t => t.assignee_id === user.id).length,
    enRetard: liste.filter(t => (joursAvantEcheance(t.date_echeance) ?? 0) < 0).length,
  }
}
